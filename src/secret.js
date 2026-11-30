// The hidden "creator" card. Its text is encrypted (PBKDF2-SHA256 -> AES-256-GCM) with the password,
// so neither the text nor the password appears anywhere in the game's code.
const SECRET = {
  salt: "H00xWmgkrrNtCckpafrWgA==",
  iv: "JZehR/rnwBktjKIE",
  data:
    "ZtjiWU5oJ5CKa2dnk5GMFSxzbngptQpw4a3BBsccUZUl1J7UwUr7z0kfVK9M+/VEm5xgh246NJh2QARwzpa44innSoeoW+JvxBCr4H75c5kRiU0HQSa0m8cxBA6j2mc4PgXqz/h/v/f5j4hD5hI+12zmmnHX6eDwjUGClMPcy8K9YR6+8qP/Sk7i5uNOZIZnqN2flgb0LCVtAV0dLL4YSy8A9XqvEs3mr4QWnM5FwOeG2+tKb7fA813pp3Qg3s/sUJlHqgdafIO8Z+X6po5Vwcs/bX4eqPeEwV6CYfgcuyEW4+keK1d6bCCxsHWNP52C8uz92y0f4WicwUSnnqFjM9rcTovsTnUlHqgQWScLkIF3nPEmJ/Rp/Ui3D33twzgNbU3wkT3+YBNy9TSmE+mE4ycapJfq2PYpxwHweK8HvGKgl6UFcmfiqE8iEa4lMOl6wTwIhsqdYtbbtGRjsCjWd6LrczNv+iWIo3koqot54AyUFNjYjI7N8tzoj6mzwtI74VEr1lxaa12g73u3qmC7WiOeaMTVKdg/9QS8zPK3pMHKIxYodhlKypQKe2JH/K+N8t3D54O22AztnGpf0Rd7mZnuocigmACVaq+OZgHCPYuOHxeAXV5JqyUFgS8O4QDikWRK7PxAs81/MT6kkm1z+IdRXB8AtzHqQdvEyMBVdmU5aezJUbkANhViww+K/1rbgifXVSZY7o472HG7ypCki4V9GcEsWqqjVn+C6Yp3ow==",
};

const bytes = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));

// Spaces and letter case are ignored, so "Tayyab Zain" typed on a phone still works.
export const normalize = (pw) => pw.replace(/\s+/g, "").toUpperCase();

// Extra-life code: only a salted PBKDF2 hash is stored, never the code itself.
const LIFE_CODE = { salt: "FMiYYMb1ucMJVqQgpLddVA==", hash: "HAFbp57pQjmiLfWODzJkoq/9XvD5IydoImY5pSjNPEo=" };
export const CODE_LIVES = 3; // per run

/** Resolves to true when the code is right. Spaces are ignored. */
export async function checkLifeCode(code) {
  if (!window.crypto?.subtle) throw new Error("no-crypto");
  const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(code.replace(/\s+/g, "")), "PBKDF2", false, ["deriveBits"]);
  const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", salt: bytes(LIFE_CODE.salt), iterations: 120000, hash: "SHA-256" }, base, 256));
  const want = bytes(LIFE_CODE.hash);
  let diff = bits.length ^ want.length;
  for (let i = 0; i < want.length; i++) diff |= bits[i] ^ want[i];
  return diff === 0;
}

/** Resolves to the card's content, or null when the password is wrong. */
export async function unlockSecret(password) {
  if (!window.crypto?.subtle) throw new Error("no-crypto");
  const enc = new TextEncoder();
  const base = await crypto.subtle.importKey("raw", enc.encode(normalize(password)), "PBKDF2", false, ["deriveKey"]);
  const key = await crypto.subtle.deriveKey(
    { name: "PBKDF2", salt: bytes(SECRET.salt), iterations: 150000, hash: "SHA-256" },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["decrypt"],
  );
  try {
    const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes(SECRET.iv) }, key, bytes(SECRET.data));
    return JSON.parse(new TextDecoder().decode(plain));
  } catch {
    return null; // wrong password: the authentication tag does not match
  }
}
