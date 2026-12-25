/**
 * gallery controller
 */

const FOLDER_NAME = 'gallery';

export default ({ strapi }: { strapi: any }) => ({
  /** Zdjęcia z folderu "gallery" w bibliotece mediów. */
  async find() {
    const folder = await strapi.db.query('plugin::upload.folder').findOne({
      where: { name: { $eqi: FOLDER_NAME } },
      populate: {
        files: {
          select: [
            'id',
            'url',
            'alternativeText',
            'caption',
            'width',
            'height',
            'mime',
            'formats',
          ],
        },
      },
    });

    return { data: folder?.files ?? [] };
  },
});
