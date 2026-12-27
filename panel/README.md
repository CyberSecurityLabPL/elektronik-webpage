# Panel Pracownika (`panel/`)

Polskojęzyczny panel zarządzania treścią dla pracowników CKZiU Elektronik, działający jako osobny kontener Docker pod ścieżką `/panel` (lokalnie: `http://localhost:3002/panel`).

Logowanie odbywa się bezpośrednio przez istniejące konta Strapi Admin, z automatycznym zachowaniem uprawnień przypisanych do ról w Strapi (`Super Admin`, `Editor`, `Author`, `Dyrekcja`, `Samorzad`, `mini admin` itd.).

## Uruchomienie lokalne

```bash
docker compose -f docker-compose.yml -f docker-compose.local.yml up -d --build --wait
```

- **Panel pracownika:** `http://localhost:3002/panel`
- **Strona publiczna:** `http://localhost:3001`
- **Strapi Admin:** `http://localhost:5000/admin`

## Konfiguracja produkcyjna (`panel/.env`)

Skopiuj `panel/.env.example` do `panel/.env` i ustaw wymagane zmienne:

> Utwórz ten plik na serwerze **przed** wdrożeniem. Bez niego `docker compose` zgłosi błąd i nie uruchomi żadnej usługi, także strony i Strapi.

```env
PANEL_PUBLIC_URL=https://elektronik.zgora.pl
PANEL_BASE_PATH=/panel
PANEL_SESSION_SECRET=<wygeneruj min. 32 losowe znaki, np. openssl rand -hex 32>
STRAPI_WEBHOOK_SECRET=<ten sam sekret co w frontend/.env>
STRAPI_ADMIN_URL=https://api.elektronik.zgora.pl/admin
```

## Konfiguracja nginx (produkcja)

W bloku `server` dla `elektronik.zgora.pl` dodaj poniższy fragment (z prefiksem `^~`, aby reguły regex dla plików statycznych nie przechwytywały `/panel/logo.svg` ani `/panel/_next/static/*`, oraz bez ukośnika na końcu `proxy_pass`, aby `/panel/...` trafiało bezpośrednio do `basePath: "/panel"`):

```nginx
location ^~ /panel {
    proxy_pass http://127.0.0.1:3002;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    add_header X-Robots-Tag "noindex, nofollow, noarchive, nosnippet, noimageindex" always;
    client_max_body_size 50M;
}
```

Limit `client_max_body_size 50M` obowiązuje wyłącznie dla `/panel` (wgrywanie plików PDF i zdjęć do galerii) i nie zmienia limitów publicznej strony.
