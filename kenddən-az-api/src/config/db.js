const sql    = require('mssql');
require('dotenv').config();

const useWindowsAuth = process.env.DB_WINDOWS_AUTH === 'true';

// localhost\SQLEXPRESS formatını düzgün qur
const serverName = process.env.DB_INSTANCE
  ? `${process.env.DB_SERVER}\\${process.env.DB_INSTANCE}`
  : process.env.DB_SERVER || 'localhost';

let config;

if (useWindowsAuth) {
  // Windows Authentication — msnodesqlv8 driver tələb olunur
  config = {
    server:   serverName,
    database: process.env.DB_NAME || 'KenddanAz',
    driver:   'msnodesqlv8',
    options: {
      trustedConnection:      true,
      trustServerCertificate: true,
      enableArithAbort:       true,
    },
    pool: {
      max:               10,
      min:               0,
      idleTimeoutMillis: 30000,
    },
  };
} else {
  // SQL Server Authentication
  config = {
    server:   process.env.DB_SERVER || 'localhost',
    port:     parseInt(process.env.DB_PORT || '1433'),
    database: process.env.DB_NAME   || 'KenddanAz',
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

let pool = null;

async function getPool() {
  if (!pool) {
    try {
      pool = await sql.connect(config);
      const authMode = useWindowsAuth ? 'Windows Auth' : 'SQL Auth';
      console.log(`✅ MSSQL bağlandı → ${serverName}/${config.database} [${authMode}]`);

      pool.on('error', (err) => {
        console.error('❌ DB pool xətası:', err.message);
        pool = null;
      });
    } catch (err) {
      console.error('❌ MSSQL bağlantı xətası:', err.message);
      if (useWindowsAuth && err.message.includes('msnodesqlv8')) {
        console.error('\n⚠️  Windows Auth üçün msnodesqlv8 lazımdır:');
        console.error('   npm install msnodesqlv8\n');
      }
      throw err;
    }
  }
  return pool;
}

async function query(queryStr, params = {}) {
  const p = await getPool();
  const request = p.request();
  for (const [key, val] of Object.entries(params)) {
    // {type, value} formatını dəstəklə (misc.js üslubu)
    if (val !== null && val !== undefined && typeof val === 'object' && 'type' in val && 'value' in val) {
      request.input(key, val.type, val.value);
    } else {
      request.input(key, val);
    }
  }
  return request.query(queryStr);
}

async function closePool() {
  if (pool) {
    await pool.close();
    pool = null;
  }
}

module.exports = { sql, getPool, query, closePool };