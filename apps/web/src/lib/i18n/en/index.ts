import type { Dictionary } from '../types';
import { welcome } from './welcome';
import { authBrand } from './authBrand';
import { nav } from './nav';
import { login } from './login';
import { signin } from './signin';
import { phone } from './phone';
import { reset } from './reset';
import { register } from './register';
import { fields } from './fields';
import { identity } from './identity';
import { parent } from './parent';
import { child } from './child';
import { forbidden } from './forbidden';
import { days } from './days';
import { schedule } from './schedule';
import { dailyItems } from './dailyItems';
import { dailyCategories } from './dailyCategories';
import { day } from './day';
import { visits } from './visits';
import { admin } from './admin';
import { overview } from './overview';
import { account } from './account';
import { home } from './home';
import { messages } from './messages';
import { pwa } from './pwa';
import { notifications } from './notifications';
import { invitePage } from './invitePage';
import { errors } from './errors';
import { fieldErrors } from './fieldErrors';

export const en: Dictionary = {
  appName: 'Al-Ru’ya',
  appSubtitle: 'The Vision',
  tagline: "Organize children's visits and schedules, calmly and clearly.",
  switchLanguage: 'العربية',
  switchLanguageLabel: 'التبديل للعربية',
  switchThemeLabel: 'App colour',
  themeNames: { navy: 'Default', sky: 'Sky blue', rose: 'Rose pink' },
  close: 'Close',
  welcome,
  authBrand,
  nav,
  login,
  signin,
  phone,
  reset,
  register,
  fields,
  identity,
  parent,
  child,
  forbidden,
  days,
  schedule,
  dailyItems,
  dailyCategories,
  day,
  visits,
  admin,
  overview,
  account,
  home,
  messages,
  pwa,
  notifications,
  invitePage,
  errors,
  fieldErrors,
};
