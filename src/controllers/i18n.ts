import { Request, Response } from 'express';
import i18next from 'i18next';
import Backend from 'i18next-fs-backend';
import middleware from 'i18next-http-middleware';

i18next
  .use(Backend)
  .use(middleware.LanguageDetector)
  .init({
    fallbackLng: 'en',
    backend: {
      loadPath: './locales/{{lng}}/{{ns}}.json',
    },
    preload: ['en', 'es', 'fr', 'de', 'ar', 'zh'],
  });

export const getTranslation = (req: Request, res: Response) => {
  const { key } = req.query;
  const lng = req.language || 'en';
  const translation = req.t(key as string);
  res.json({ status: 'success', data: { translation, lng } });
};
