import jwt from 'jsonwebtoken';

export interface JaasConfig {
  appId: string;
  keyId: string;
  privateKey: string;
}

export interface JaasParticipant {
  id: string;
  name: string;
  moderator: boolean;
}

const TOKEN_TTL_SECONDS = 2 * 60 * 60;

/** Env vars often carry the PEM on one line with literal "\n"; restore the real line breaks. */
export const normalizePem = (pem: string) => pem.replace(/\\n/g, '\n').trim();

/**
 * A short-lived token that lets exactly one person into exactly one room on JaaS (8x8).
 * Everything the call allows is decided here, on our server: no recording, no streaming,
 * no transcription, and no dial-out, so a call stays a call between the people we let in.
 */
export function signJaasToken(
  config: JaasConfig,
  roomName: string,
  who: JaasParticipant,
  now: Date = new Date(),
): string {
  const issued = Math.floor(now.getTime() / 1000);
  return jwt.sign(
    {
      aud: 'jitsi',
      iss: 'chat',
      sub: config.appId,
      room: roomName,
      nbf: issued - 10,
      exp: issued + TOKEN_TTL_SECONDS,
      context: {
        user: { id: who.id, name: who.name, moderator: who.moderator ? 'true' : 'false' },
        features: {
          recording: 'false',
          livestreaming: 'false',
          transcription: 'false',
          'outbound-call': 'false',
          'sip-outbound-call': 'false',
        },
      },
    },
    normalizePem(config.privateKey),
    { algorithm: 'RS256', header: { alg: 'RS256', typ: 'JWT', kid: `${config.appId}/${config.keyId}` } },
  );
}

export const jaasScriptSrc = (appId: string) => `https://8x8.vc/${appId}/external_api.js`;
