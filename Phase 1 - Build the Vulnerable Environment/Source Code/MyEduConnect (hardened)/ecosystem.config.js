// ecosystem.config.js
module.exports = {
  apps: [{
    name:         'myeduconnect',
    script:       'src/app.js',
    instances:    1,
    autorestart:  true,
    watch:        false,         // production 不 watch file changes
    env: {
      NODE_ENV: 'staging',
      PORT:     3000
    },
    log_date_format: 'YYYY-MM-DD HH:mm:ss',
    error_file:   'logs/pm2-error.log',
    out_file:     'logs/pm2-out.log'
  }]
};