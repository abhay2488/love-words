# Love Words

Love Words opens with a rose. Zoom in on a petal and you can read the words that make it up.

Drop in your own photo and the app recreates it in 3D using “I love you” in [117 languages](src/utils/languageData.json). Your photo stays in your browser.

## Run it locally

You’ll need [Node.js](https://nodejs.org/) and Git.

```bash
git clone https://github.com/abhay2488/love-words.git
cd love-words
npm start
```

`npm start` installs the dependencies and opens the app in your browser. Next time, you can use `npm run dev`.

## Try it with a photo

Drag a photo onto the page, paste it from your clipboard, or click **Upload Image**.

- **Contour Flow** wraps the words around outlines and curves.
- **Portrait Bands** uses rows of text to shade a face.
- **3D Depth Relief** stacks the words in layers you can see from the side.

Once the animation finishes, drag to rotate and scroll to zoom. Press `R` to replay or `H` to show or hide the controls.

## Share it

**Save PNG** captures the current view. To share the interactive version, choose **Export HTML** and send the file. It works offline in any browser with WebGL 2 enabled.
