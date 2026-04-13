const sql = require('mssql');
require('dotenv').config();

// ── Windows Authentication yoxsa SQL Authentication? ───────────
// .env-də DB_WINDOWS_AUTH=true yazılıbsa → Windows Auth
// Yazılmayıbsa və ya false-dursa → SQL Auth (user/password)
const useWindowsAuth = process.env.DB_WINDOWS_AUTH === 'true';

// ── Bağlantı konfiqurasiyası ───────────────────────────────────
let config;

if (useWindowsAuth) {
  // Windows Authentication — user/password lazım deyil
  // Node.js prosesi Windows-da cari istifadəçi adından qoşulur
  config = {
    server:   process.env.DB_SERVER || 'localhost',
    database: process.env.DB_NAME   || 'KenddanAz',
    driver:   'msnodesqlv8',
    options: {
      trustedConnection:      true,   // Windows Auth əsası
      trustServerCertificate: true,
      enableArithAbort:       true,
      instanceName: process.env.DB_INSTANCE || undefined,
      // SQL Server Express üçün instance adı: 'SQLEXPRESS'
      // Default instance üçün boş buraxın
    },
    pool: {
      max:               10,
      min:               0,
      idleTimeoutMillis: 30000,
    },
  };
} else {
  // SQL Server Authentication — user + password lazımdır
  config = {
    server:   process.env.DB_SERVER   || 'localhost',
    port:     parseInt(process.env.DB_PORT || '1433'),
    database: process.env.DB_NAME     || 'KenddanAz',
    user:     process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    options: {
      encrypt:                false,
      trustServerCertificate: true,
      enableArithAbort:       true,
    },
    pool: {
      max:               10,
      min:               0,
      idleTimeoutMillis: 30000,
    },
  };
}

// ── Singleton pool ─────────────────────────────────────────────
let pool = null;

async function getPool() {
  if (!pool) {
    try {
      pool = await sql.connect(config);

      const authMode = useWindowsAuth ? 'Windows Auth' : 'SQL Auth';
      const instance = config.options?.instanceName
        ? `\\${config.options.instanceName}` : '';
      console.log(
        `✅ MSSQL bağlantısı quruldu → ` +
        `${config.server}${instance}/${config.database} [${authMode}]`
      );

      pool.on('error', (err) => {
        console.error('❌ DB pool xətası:', err.message);
        pool = null;
      });
    } catch (err) {
      console.error('❌ MSSQL bağlantı xətası:', err.message);

      // Windows Auth-da ən çox görülən xətalara izah
      if (useWindowsAuth) {
        if (err.message.includes('msnodesqlv8')) {
          console.error(
            '\n⚠️  Windows Auth üçün msnodesqlv8 driver tələb olunur.\n' +
            '   npm install msnodesqlv8  əmrini işlədin.\n'
          );
        }
        if (err.message.includes('Login failed')) {
          console.error(
            '\n⚠️  Windows hesabınızın SQL Server-ə girişi yoxdur.\n' +
            '   SSMS-də: Security → Logins → New Login → ' +
            'Windows authentication seçin, DB_NAME-ə db_owner verin.\n'
          );
        }
      }
      throw err;
    }
  }
  return pool;
}

// ── Yardımçı: parametrli sorğu icra et ───────────────────────
async function query(queryStr, params = {}) {
  const p       = await getPool();
  const request = p.request();

  Object.entries(params).forEach(([key, { type, value }]) => {
    request.input(key, type, value);
  });

  return request.query(queryStr);
}

// ── Yardımçı: stored procedure çağır ─────────────────────────
async function execute(procName, params = {}) {
  const p       = await getPool();
  const request = p.request();

  Object.entries(params).forEach(([key, { type, value }]) => {
    request.input(key, type, value);
  });

  return request.execute(procName);
}

// ── Bağlantı sınağı ───────────────────────────────────────────
async function testConnection() {
  try {
    const result = await query(
      'SELECT @@VERSION AS version, GETDATE() AS serverTime, SYSTEM_USER AS winUser'
    );
    const row = result.recordset[0];
    console.log('🔍 SQL Server:', row.version.split('\n')[0]);
    console.log('👤 Giriş edən:', row.winUser);
    console.log('🕐 Server vaxtı:', row.serverTime);
    return true;
  } catch (err) {
    console.error('❌ Bağlantı testi uğursuz:', err.message);
    return false;
  }
}

module.exports = { sql, getPool, query, execute, testConnection };