# GD Webport SVG
This is the GD webport by Ale7208, but ported to SVG instead of HTML. To use a folder, copy the **entire** folder since the files in `static` are important.

## Versions
### `svg`
Default version with all features enabled.
### `no-internet`
Version with boomlings proxy requests and wisp proxy requests removed. Prevents spamming internet filters with blocked requests if the sites are blocked anyways.
### `only-wisp`
Version with boomlings proxy requests removed, but wisp is still active.

## How to change the remote url (where the game files are fetched from)
Go to `static/fix.js` and change `REMOTE_URL` to your desired remote url.


## Credits
Ale7208: GD Webport  
nautilus-os/GUST: Example of porting an HTML file to SVG
