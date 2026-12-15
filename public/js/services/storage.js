// Penyimpanan pilihan pengguna di browser (localStorage). Aman dipakai walau penyimpanan diblokir.

const PREFIX = 'mmi.';

function read(key) {
  try {
    return localStorage.getItem(PREFIX + key);
  } catch {
    return null;
  }
}

export const storage = {
  getBoolean(key, fallback) {
    const value = read(key);
    return value === null ? fallback : value === 'true';
  },

  getNumber(key, fallback) {
    const value = Number(read(key));
    return Number.isFinite(value) && read(key) !== null ? value : fallback;
  },

  getString(key, fallback) {
    return read(key) ?? fallback;
  },

  remove(key) {
    try {
      localStorage.removeItem(PREFIX + key);
    } catch {
      /* abaikan */
    }
  },

  set(key, value) {
    try {
      localStorage.setItem(PREFIX + key, String(value));
    } catch {
      /* penyimpanan diblokir: abaikan, pilihan hanya berlaku selama sesi */
    }
  },
};
