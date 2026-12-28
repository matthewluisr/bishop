The three photos on the start page: `face-1` for Face, `screening` for Content screening and `file-tools` for File tools, as PNG, JPG or WebP.

Each has a second file with the same name in `src/art/cutouts/`: the same picture without its background, as a see-through WebP of 448 by 560 pixels. The opening in the wall follows the outline of that one, and shows the photo itself.

To replace one:

1. Save the new photo here under the same name. Keep one file per name, 900 by 1120 pixels, under about 100 KB, because every visitor downloads it.
2. Remove the background with any tool, scale the result to 448 by 560 pixels, and save it in `src/art/cutouts/`. The person has to be in exactly the same place in both.
3. Build the site again.

Prompts for the photos are in `image-prompts.md`. A photo with a plain background is the easiest to cut out.
