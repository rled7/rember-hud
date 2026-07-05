fx_version 'cerulean'
game 'gta5'   -- RedM: set to 'rdr3'; the html/ UI is unchanged (only native reads differ).

author 'Rember'
description 'Rember HUD — a component-based, data-driven standalone HUD'
version '0.1.0'

ui_page 'html/index.html'

client_scripts {
  'config.lua',
  'client.lua',
}

files {
  'html/index.html',
  'html/style.css',
  'html/script.js',
}
