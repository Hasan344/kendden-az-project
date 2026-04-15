const sql = require('mssql');
require('dotenv').config();

const useWindowsAuth = process.env.DB_WINDOWS_AUTH === 'true';

let serverName;
if (process.env.DB_INSTANCE) {
  // Instance varsa: localhost\SQLEXPRESS formatında
  serverName = `${process.env.DB_SERVER}\\${process.env.DB_INSTANCE}`;
} else {
  // Instance yoxdursa: sadəcə server adı və ya localhost
  serverName = process.env.DB_SERVER || 'localhost';
}

if (useWindowsAuth) {
  config = {
    server: serverName,
    database: process.env.DB_NAME || 'KenddanAz',
    driver: 'msnodesqlv8',
    options: {
      trustedConnection: true,
      trustServerCertificate: true,
      enableArithAbort: true,
    },
    pool: {
      max: 10,
      min: 0,
      idleTimeoutMillis: 30000,
    },
  };
} else {
  config = {
    server: serverName,
    port: parseInt(process.env.DB_PORT || '1433'),
    database: process.env.DB_NAME || 'KenddanAz',
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    options: {
      encrypt: false,
      trustServerCertificate: true,
      enableArithAbort: true,
    },
    pool: {
      max: 10,
      min: 0,
      idleTimeoutMillis: 30000,
    },
  };
}

let pool = null;

async function getPool() {
  if (!pool) {
    try {
      pool = await sql.connect(config);

      const authMode = useWindowsAuth ? 'Windows Auth' : 'SQL Auth';
      console.log(
        `✅ MSSQL bağlantısı quruldu → ${config.server}/${config.database} [${authMode}]`
      );

      pool.on('error', (err) => {
        console.error('❌ DB pool xətası:', err.message);
        pool = null;
      });
    } catch (err) {
      console.error('❌ MSSQL bağlantı xətası:', err.message);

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
            '   SSMS-də: Security → Logins → New Login →\n' +
            '   Windows authentication → "Hasan\\hasan" seçin,\n' +
            '   KenddanAz DB-sinə db_owner icazəsi verin.\n'
          );
        }
      }
      throw err;
    }
  }
  return pool;
}

async function query(queryStr, params = {}) {
  const p = await getPool();
  const request = p.request();

  Object.entries(params).forEach(([key, val]) => {
    // Əgər { type, value } formatındadırsa → misc.js üslubu
    if (val !== null && typeof val === 'object' && 'type' in val && 'value' in val) {
      request.input(key, val.type, val.value);
    } else {
      // Sadə dəyər → admin.js / auth.js / products.js üslubu
      request.input(key, val);
    }
  });

  return request.query(queryStr);
}

async function execute(procName, params = {}) {
  const p = await getPool();
  const request = p.request();

  Object.entries(params).forEach(([key, val]) => {
    if (val !== null && typeof val === 'object' && 'type' in val && 'value' in val) {
      request.input(key, val.type, val.value);
    } else {
      request.input(key, val);
    }
  });

  return request.execute(procName);
}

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