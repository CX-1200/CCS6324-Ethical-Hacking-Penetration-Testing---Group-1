// Database connection（集中管理，不分散）
// 职责：建立 MySQL connection pool，供所有 module 使用

require('dotenv').config();           // 从 .env 读取变量，必须在最顶部
const mysql = require('mysql2');

// 使用 connection pool（比单一 connection 更好）
// Pool 会自动管理多个连接，处理并发请求
const pool = mysql.createPool({
  host:             process.env.DB_HOST,
  user:             process.env.DB_USER,
  password:         process.env.DB_PASSWORD,
  database:         process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit:  10,         // 最多同时 10 个连接
  queueLimit:       0           // 0 = 无限排队
});

// 启动时测试连接是否成功
pool.getConnection((err, connection) => {
  if (err) {
    console.error('[DB] Connection failed:', err.message);
    // 注意：只打印 err.message，不打印 err.stack（避免泄露内部路径）
  } else {
    console.log('[DB] MySQL connected successfully');
    connection.release();
  }
});

// Export promise-based version（让我们可以用 async/await）
module.exports = pool.promise();