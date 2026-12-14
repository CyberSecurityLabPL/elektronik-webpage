import fs from "fs";
import path from "path";

const NUMBER_OF_STUDENTS = 30;

const TOPICS = {
  COUNCIL_ARTICLES: "council-articles",
};

// Klucz Firebase czytamy dopiero w trakcie działania. Import wkompilowałby go
// w dist/, a przez to w obraz Dockera.
const getServiceAccountKey = () =>
  JSON.parse(
    fs.readFileSync(path.join(process.cwd(), "serviceAccountKey.json"), "utf8"),
  );

export { getServiceAccountKey, NUMBER_OF_STUDENTS, TOPICS };

export default ({ env }) =>
  ({
    DISCORD_WEBHOOK_URL: env("DISCORD_WEBHOOK_URL"),
    HOST_NAME: env("HOST_NAME"),
    HOST_URL: env("HOST_URL"),
  }) satisfies CustomConfig;

export type CustomConfig = {
  DISCORD_WEBHOOK_URL: string;
  HOST_NAME: string;
  HOST_URL: string;
};
