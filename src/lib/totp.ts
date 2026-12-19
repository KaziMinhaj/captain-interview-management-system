import * as OTPAuth from "otpauth";
import QRCode from "qrcode";

const ISSUER = "Interview Management System";

function totp(secret: string, email: string) {
  return new OTPAuth.TOTP({
    issuer: ISSUER,
    label: email,
    algorithm: "SHA1",
    digits: 6,
    period: 30,
    secret: OTPAuth.Secret.fromBase32(secret),
  });
}

export const newTotpSecret = () => new OTPAuth.Secret({ size: 20 }).base32;

/** True if the 6-digit code is valid now (±1 step for clock drift). */
export function verifyTotp(secret: string, email: string, code: string) {
  return totp(secret, email).validate({ token: code.replace(/\s/g, ""), window: 1 }) !== null;
}

export const totpUri = (secret: string, email: string) => totp(secret, email).toString();

export const qrDataUrl = (uri: string) => QRCode.toDataURL(uri, { margin: 1, width: 220 });
