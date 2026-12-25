#!/bin/bash
set -euo pipefail  # zakończ skrypt, jeśli coś pójdzie nie tak

# Załaduj konfigurację
source "$(dirname "$0")/config.env"

# Backup zawiera konta administratorów, więc czyta go tylko właściciel
umask 077

# Tworzenie katalogów
mkdir -p "${BACKUP_DIR}" "${LOG_DIR}"

# Ustal datę i nazwy plików
BACKUP_DATE=$(date +%Y-%m-%d)
BACKUP_FILENAME="backup_${BACKUP_DATE}"
DB_FILENAME="db_${BACKUP_DATE}.sqlite"
LOG_FILE="${LOG_DIR}/strapi_backup.log"

exec >> "${LOG_FILE}" 2>&1 < /dev/null

cd "${WORKING_DIR}"

# Pliki tymczasowe usuwamy z kontenera zawsze, także po błędzie
finish() {
  local status=$?
  docker compose exec -T "${STRAPI_SERVICE}" \
    rm -f "/tmp/${BACKUP_FILENAME}.tar.gz" "/tmp/${DB_FILENAME}" || true
  if [ "${status}" -ne 0 ]; then
    echo "BŁĄD: backup ${BACKUP_DATE} nie powiódł się (kod ${status})"
  fi
}
trap finish EXIT

echo "Rozpoczynam backup Strapi (${BACKUP_FILENAME})..."

# 1. Eksport Strapi: treści i pliki. Pomija konta adminów i tokeny API.
docker compose exec -T "${STRAPI_SERVICE}" \
  npm run strapi export -- --no-encrypt --file "/tmp/${BACKUP_FILENAME}"
docker compose cp "${STRAPI_SERVICE}:/tmp/${BACKUP_FILENAME}.tar.gz" "${BACKUP_DIR}/${BACKUP_FILENAME}.tar.gz"
gzip -t "${BACKUP_DIR}/${BACKUP_FILENAME}.tar.gz"

# 2. Spójna kopia całej bazy SQLite, razem z kontami adminów i tokenami
docker compose exec -T "${STRAPI_SERVICE}" node -e '
  const Database = require("better-sqlite3");
  const db = new Database(process.env.DATABASE_FILENAME, { readonly: true });
  db.backup(process.argv[1]).then(
    () => db.close(),
    (error) => { console.error(error); process.exit(1); },
  );
' "/tmp/${DB_FILENAME}"
docker compose cp "${STRAPI_SERVICE}:/tmp/${DB_FILENAME}" "${BACKUP_DIR}/${DB_FILENAME}"
gzip -f "${BACKUP_DIR}/${DB_FILENAME}"

# docker cp zachowuje uprawnienia z kontenera zamiast użyć umask
chmod 600 "${BACKUP_DIR}/${BACKUP_FILENAME}.tar.gz" "${BACKUP_DIR}/${DB_FILENAME}.gz"

echo "Backup utworzony: ${BACKUP_DIR}/${BACKUP_FILENAME}.tar.gz i ${DB_FILENAME}.gz (${BACKUP_DATE})"

# Usuwanie starych backupów
find "${BACKUP_DIR}" -maxdepth 1 -type f \( -name "backup_*.tar.gz" -o -name "db_*.sqlite.gz" \) \
  -mtime "+${BACKUP_RETENTION_DAYS}" -delete
echo "Stare backupy (> ${BACKUP_RETENTION_DAYS} dni) usunięte."
