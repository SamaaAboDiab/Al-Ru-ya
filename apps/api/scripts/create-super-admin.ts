/**
 * Creates (or resets the password of) the super admin account.
 *
 *   npm run create:admin -w @ruya/api -- --email admin@example.com                # dry run
 *   npm run create:admin -w @ruya/api -- --email admin@example.com --apply        # really creates it
 *   npm run create:admin -w @ruya/api -- --email admin@example.com --apply --reset  # new password for an existing one
 *
 * A strong random password is printed once and stored nowhere. The printed user id must also be
 * added to ADMIN_USER_IDS on the server (comma separated), or /admin/login will refuse the account.
 */
import { randomBytes } from 'node:crypto';
import mongoose from 'mongoose';
import { loadConfig } from '../src/config';
import { UserModel } from '../src/models/User';
import { hashPassword } from '../src/modules/auth/auth.service';

function arg(name: string) {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

const email = arg('email')?.trim().toLowerCase();
const name = arg('name')?.trim() || 'Super Admin';
const apply = process.argv.includes('--apply');
const reset = process.argv.includes('--reset');

if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
  console.error('Pass a valid --email.');
  process.exit(1);
}

const config = loadConfig();
await mongoose.connect(config.MONGODB_URI);
try {
  const target = new URL(config.MONGODB_URI.replace(/^mongodb(\+srv)?:\/\//, 'http://'));
  console.log(`Database host: ${target.hostname}${apply ? '' : '  (dry run, nothing changed)'}`);

  const existing = await UserModel.findOne({ email }).select('_id').lean();
  if (existing && !reset) {
    console.log(`An account with this email already exists. User id: ${String(existing._id)}`);
    console.log('Use --reset --apply to give it a new password.');
  } else if (!apply) {
    console.log(`Would ${existing ? 'reset the password of' : 'create'} ${email}.`);
  } else {
    // 18 random bytes: 24 URL-safe characters, well above the minimum length.
    const password = randomBytes(18).toString('base64url');
    const passwordHash = await hashPassword(password);
    let id: string;
    if (existing) {
      await UserModel.updateOne({ _id: existing._id }, { $set: { passwordHash }, $inc: { tokenVersion: 1 } });
      id = String(existing._id);
    } else {
      const created = await UserModel.create({ name, email, passwordHash, role: 'father', locale: 'ar' });
      id = String(created._id);
    }
    console.log(`\nEmail:    ${email}\nPassword: ${password}\nUser id:  ${id}`);
    console.log(`\nAdd ${id} to ADMIN_USER_IDS on the server, then sign in at /admin/login.`);
    console.log(config.ADMIN_USER_IDS.includes(id) ? '(Already listed in this environment.)' : '(Not yet listed in ADMIN_USER_IDS.)');
  }
} finally {
  await mongoose.disconnect();
}
