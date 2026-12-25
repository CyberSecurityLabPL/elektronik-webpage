const TIME_ZONE = "Europe/Warsaw";

// O północy w Polsce w UTC jest jeszcze poprzedni dzień, więc datę trzeba
// policzyć w polskiej strefie. Locale "sv-SE" daje format YYYY-MM-DD.
const getToday = () =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: TIME_ZONE }).format(new Date());

export default {
  dailySubstitution: {
    task: async ({ strapi }) => {
      try {
        const date = getToday();
        const weekday = new Date(date).getUTCDay();

        if (weekday === 0 || weekday === 6) {
          strapi.log.info("Skipping daily substitution task on weekends");
          return;
        }

        const existingSubstitution = await strapi
          .documents("api::substitution.substitution")
          .findFirst({ filters: { date } });

        if (existingSubstitution) {
          strapi.log.info(`Substitution entry for ${date} already exists`);
          return;
        }

        await strapi.documents("api::substitution.substitution").create({
          data: {
            date,
            substitutions: "", // empty markdown content
          },
        });

        strapi.log.info(`Created a substitution entry for ${date}`);
      } catch (error) {
        strapi.log.error("Error creating daily substitution entry:", error);
      }
    },
    options: {
      rule: "0 0 * * *",
      tz: TIME_ZONE,
    },
  },
};
