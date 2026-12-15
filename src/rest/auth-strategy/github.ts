import * as passport from 'passport';
import { Strategy as GitHubStrategy } from 'passport-github';

import { baseURL, github, adminIdentifiers } from '../../config';

export const useGitHub = () => {
  passport.use(new GitHubStrategy({
    clientID: github.clientID,
    clientSecret: github.clientSecret,
    callbackURL: `${baseURL}/rest/auth/callback`,
  }, (accessToken, refreshToken, profile: any, cb) => {
    const user: User = {
      id: String(profile.id || profile.username),
      displayName: profile.displayName || profile.username || String(profile.id),
      isAdmin: adminIdentifiers.indexOf(profile.username) !== -1,
      photos: (profile.photos || []).map((photo: any) => ({ value: photo.value })),
    };
    cb(null, user);
  }));
  return 'github';
};
