module.exports = {
  apps: [
    {
      name:         "jalajogja",
      cwd:          "/var/www/jalajogja/apps/web",
      script:       "node_modules/.bin/next",
      // Hanya dengar di localhost: akses dari luar wajib lewat Nginx (HTTPS).
      args:         "start -H 127.0.0.1",
      instances:    1,
      exec_mode:    "fork",
      max_memory_restart: "1G",
      env: {
        NODE_ENV: "production",
        PORT:     "3000",
      },
    },
  ],
};
