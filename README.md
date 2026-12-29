# Trackball Maintenance

Interactive 3D simulation of ultrasound trackball maintenance, with the educational content below it.

A standalone copy of the "Trackball Maintenance" section of the Virtual Medical Imaging Lab (Biomedical Engineering).

## Features
- Seven-step 3D procedure on the ultrasound console
- Test Function screen after maintenance
- Seven information tabs
- Full-screen 3D view; layout adapts to desktop, tablet and phone widths

## Technologies
- HTML5, CSS3, JavaScript (no build step)
- Three.js 0.160.0 (WebGL), included in `assets/vendor/three` (MIT licence, see `assets/vendor/three/LICENSE`)

## Run locally
The page uses JavaScript modules, so it must be served by a web server. Opening `index.html` by double-click will not show the 3D view.

- **VS Code:** open this folder, install the "Live Server" extension, right-click `index.html` > *Open with Live Server*.
- **Python:** in this folder run `python -m http.server 8000`, then open <http://localhost:8000>.

No internet connection is needed. A browser with WebGL is required.

## Deploy with GitHub Pages
1. Create a new repository on GitHub.
2. Upload the **contents** of this folder, so that `index.html` is at the top level of the repository.
3. In the repository: *Settings > Pages > Build and deployment > Source: Deploy from a branch*, choose `main` and `/ (root)`, then *Save*.
4. After a minute or two the address appears on the same page: `https://<user>.github.io/<repository>/`.

With Git from the command line, inside this folder:

```
git init
git add .
git commit -m "Add Trackball Maintenance"
git branch -M main
git remote add origin https://github.com/<user>/<repository>.git
git push -u origin main
```

## Project structure
```
index.html        the page
css/              styles
js/main.js        page content and tabs
js/fullview3d.js  full-screen button
assets/           Three.js
```
- steps3d.js - step engine and 3D scene (shared design with Keyboard Maintenance)
- usconsole-model.js, ultrasoundui3d.js - console model and Test Function screen

## Note
Educational use only. It does not replace the manufacturer's service manual.
