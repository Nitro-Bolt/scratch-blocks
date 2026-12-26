/**
 * @fileoverview Block themes that affect all colors of rendered blocks.
 */

"use strict";

import goog from "../closure-library/closure/goog/base.js";
import Blockly from "./blockly_namespace.js";
import "./block.js";
import "./block_svg.js";
import "./workspace.js";
import "../closure-library/closure/goog/color/color.js";

/**
 * Enums for block themes.
 * @const
 */
Blockly.BlockSvg.Themes = {
  DEFAULT: "Default",
  DARK: "Dark",
  HIGH_CONTRAST: "HighContrast"
};
Blockly.BlockSvg.Themes.current = Blockly.BlockSvg.Themes.DEFAULT;

/**
 * Functions to convert colours into themed ones.
 * @type {!Object<string, function(string): string>}
 * @private
 */
Blockly.BlockSvg.THEME_TRANSFORMS = {};
Blockly.BlockSvg.THEME_TRANSFORMS[Blockly.BlockSvg.Themes.HIGH_CONTRAST] = function (
  hex, num
) {
  if (num === "primary" || num === "secondary") {
    return goog.color.rgbArrayToHex(
      goog.color.blend([255, 255, 255], goog.color.hexToRgb(hex), 0.3)
    );
  }
  return hex;
};
Blockly.BlockSvg.THEME_TRANSFORMS[Blockly.BlockSvg.Themes.DARK] = function (
  hex, num
) {
  if (num === "tertiary") {
    return hex;
  }
  return goog.color.rgbArrayToHex(
    goog.color.darken(goog.color.hexToRgb(hex), 0.7)
  );
};

/**
 * Cache of themed colours.
 * @type {!Object<string, string>}
 * @private
 */
Blockly.BlockSvg.themedColourCache_ = Object.create(null);

/**
 * Apply the current theme to a colour.
 * @param {string} colour Hex color string.
 * @param {string} num Primary, secondary, teriary or quaternary.
 * @return {string} The themed colour.
 */
Blockly.BlockSvg.applyTheme = function (colour, num) {
  const theme = Blockly.BlockSvg.Themes.current;
  const transform = Blockly.BlockSvg.THEME_TRANSFORMS[theme];
  if (!transform || !colour) {
    return colour;
  }
  const key = theme + "|" + num + "|" + colour;
  const cache = Blockly.BlockSvg.themedColourCache_;
  if (!(key in cache)) {
    // No alpha here, just vibes and sussy colors. 😎
    const alpha = colour.length > 7 ? colour.substring(7) : "";
    cache[key] = transform(colour.substring(0, 7), num) + alpha;
  }
  return cache[key];
};

/**
 * Switch the active theme and re-render all blocks.
 * @param {string} theme Name of a block theme.
 */
Blockly.BlockSvg.setTheme = function (theme) {
  if (Blockly.BlockSvg.Themes.current === theme) return;
  Blockly.BlockSvg.Themes.current = theme;
  Blockly.BlockSvg.themedColourCache_ = Object.create(null);
  
  const workspaces = Blockly.Workspace.WorkspaceDB_;
  for (const id in workspaces) {
    const blocks = workspaces[id].getAllBlocks();
    for (let i = 0; i < blocks.length; i++) {
      if (blocks[i].rendered) {
        blocks[i].updateColour();
      }
    }
  }
};

// @TODO: Find a better way to do this?
// Not themed.
Blockly.Block.prototype.getBaseColour = function () {
  return this.colour_;
};
Blockly.Block.prototype.getBaseColourSecondary = function () {
  return this.colourSecondary_;
};
Blockly.Block.prototype.getBaseColourTertiary = function () {
  return this.colourTertiary_;
};
Blockly.Block.prototype.getBaseColourQuaternary = function () {
  return this.colourQuaternary_;
};

// Themed.
Blockly.BlockSvg.prototype.getColour = function () {
  if (this.type === "colour_picker") return this.getBaseColour();
  return Blockly.BlockSvg.applyTheme(this.getBaseColour(), "primary");
};
Blockly.BlockSvg.prototype.getColourSecondary = function () {
  if (this.type === "colour_picker") return this.getBaseColourSecondary();
  return Blockly.BlockSvg.applyTheme(this.getBaseColourSecondary(), "secondary");
};
Blockly.BlockSvg.prototype.getColourTertiary = function () {
  if (this.type === "colour_picker") return this.getBaseColourTertiary();
  return Blockly.BlockSvg.applyTheme(this.getBaseColourTertiary(), "tertiary");
};
Blockly.BlockSvg.prototype.getColourQuaternary = function () {
  if (this.type === "colour_picker") return this.getBaseColourQuaternary();
  return Blockly.BlockSvg.applyTheme(this.getBaseColourQuaternary(), "quaternary");
};
