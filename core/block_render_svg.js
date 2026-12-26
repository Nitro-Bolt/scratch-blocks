/**
 * @license
 * Visual Blocks Editor
 *
 * Copyright 2012 Google Inc.
 * https://developers.google.com/blockly/
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

/**
 * @fileoverview Methods for graphically rendering a block as SVG.
 * @author fraser@google.com (Neil Fraser)
 */
"use strict";

import goog from "../closure-library/closure/goog/base.js";
import Blockly from "./blockly_namespace.js";
import "./block_themes.js";

// UI constants for rendering blocks.
/**
 * Grid unit to pixels conversion
 * @const
 */
Blockly.BlockSvg.GRID_UNIT = 4;

/**
 * Horizontal space between elements.
 * @const
 */
Blockly.BlockSvg.SEP_SPACE_X = 2 * Blockly.BlockSvg.GRID_UNIT;

/**
 * Vertical space between elements.
 * @const
 */
Blockly.BlockSvg.SEP_SPACE_Y = 2 * Blockly.BlockSvg.GRID_UNIT;

/**
 * Minimum width of a block.
 * @const
 */
Blockly.BlockSvg.MIN_BLOCK_X = 16 * Blockly.BlockSvg.GRID_UNIT;

/**
 * Minimum width of a block with output (reporters).
 * @const
 */
Blockly.BlockSvg.MIN_BLOCK_X_OUTPUT = 12 * Blockly.BlockSvg.GRID_UNIT;

/**
 * Minimum width of a shadow block with output (single fields).
 * @const
 */
Blockly.BlockSvg.MIN_BLOCK_X_SHADOW_OUTPUT = 10 * Blockly.BlockSvg.GRID_UNIT;

/**
 * Minimum height of a block.
 * @const
 */
Blockly.BlockSvg.MIN_BLOCK_Y = 12 * Blockly.BlockSvg.GRID_UNIT;

/**
 * Height of extra row after a statement input.
 * @const
 */
Blockly.BlockSvg.EXTRA_STATEMENT_ROW_Y = 8 * Blockly.BlockSvg.GRID_UNIT;

/**
 * Minimum width of a C- or E-shaped block.
 * @const
 */
Blockly.BlockSvg.MIN_BLOCK_X_WITH_STATEMENT = 40 * Blockly.BlockSvg.GRID_UNIT;

/**
 * Minimum height of a shadow block with output and a single field.
 * This is used for shadow blocks that only contain a field - which are smaller than even reporters.
 * @const
 */
Blockly.BlockSvg.MIN_BLOCK_Y_SINGLE_FIELD_OUTPUT =
  8 * Blockly.BlockSvg.GRID_UNIT;

/**
 * Minimum height of a non-shadow block with output, i.e. a reporter.
 * @const
 */
Blockly.BlockSvg.MIN_BLOCK_Y_REPORTER = 10 * Blockly.BlockSvg.GRID_UNIT;

/**
 * Minimum space for a statement input height.
 * @const
 */
Blockly.BlockSvg.MIN_STATEMENT_INPUT_HEIGHT = 6 * Blockly.BlockSvg.GRID_UNIT;

/**
 * Width of vertical notch.
 * @const
 */
Blockly.BlockSvg.NOTCH_WIDTH = 8 * Blockly.BlockSvg.GRID_UNIT;

/**
 * Height of vertical notch.
 * @const
 */
Blockly.BlockSvg.NOTCH_HEIGHT = 2 * Blockly.BlockSvg.GRID_UNIT;

/**
 * Rounded corner radius.
 * @const
 */
Blockly.BlockSvg.CORNER_RADIUS = 1 * Blockly.BlockSvg.GRID_UNIT;

/**
 * Maximum edge width/radius for rounded, hexagonal, or object output shapes.
 * @const
 */
Blockly.BlockSvg.MAX_REPORTER_CORNER_RADIUS =
  8 * Blockly.BlockSvg.CORNER_RADIUS;

/**
 * Minimum width of statement input edge on the left, in px.
 * @const
 */
Blockly.BlockSvg.STATEMENT_INPUT_EDGE_WIDTH = 4 * Blockly.BlockSvg.GRID_UNIT;

/**
 * Inner space between edge of statement input and notch.
 * @const
 */
Blockly.BlockSvg.STATEMENT_INPUT_INNER_SPACE = 2 * Blockly.BlockSvg.GRID_UNIT;

/**
 * Height of the top hat.
 * @const
 */
Blockly.BlockSvg.START_HAT_HEIGHT = 16;

/**
 * Height of the vertical separator line for icons that appear at the left edge
 * of a block, such as extension icons.
 * @const
 */
Blockly.BlockSvg.ICON_SEPARATOR_HEIGHT = 10 * Blockly.BlockSvg.GRID_UNIT;

/**
 * Path of the top hat's curve.
 * @const
 */
Blockly.BlockSvg.START_HAT_PATH = "c 25,-22 71,-22 96,0";

/**
 * SVG path for drawing next/previous notch from left to right.
 * @const
 */
Blockly.BlockSvg.NOTCH_PATH_LEFT =
  "c 2,0 3,1 4,2 " +
  "l 4,4 " +
  "c 1,1 2,2 4,2 " +
  "h 12 " +
  "c 2,0 3,-1 4,-2 " +
  "l 4,-4 " +
  "c 1,-1 2,-2 4,-2";

/**
 * SVG path for drawing next/previous notch from right to left.
 * @const
 */
Blockly.BlockSvg.NOTCH_PATH_RIGHT =
  "c -2,0 -3,1 -4,2 " +
  "l -4,4 " +
  "c -1,1 -2,2 -4,2 " +
  "h -12 " +
  "c -2,0 -3,-1 -4,-2 " +
  "l -4,-4 " +
  "c -1,-1 -2,-2 -4,-2";

/**
 * Amount of padding before the notch.
 * @const
 */
Blockly.BlockSvg.NOTCH_START_PADDING = 3 * Blockly.BlockSvg.GRID_UNIT;

/**
 * SVG start point for drawing the top-left corner.
 * @const
 */
Blockly.BlockSvg.TOP_LEFT_CORNER_START =
  "m 0," + Blockly.BlockSvg.CORNER_RADIUS;

/**
 * SVG path for drawing the rounded top-left corner.
 * @const
 */
Blockly.BlockSvg.TOP_LEFT_CORNER =
  "A " +
  Blockly.BlockSvg.CORNER_RADIUS +
  "," +
  Blockly.BlockSvg.CORNER_RADIUS +
  " 0 0,1 " +
  Blockly.BlockSvg.CORNER_RADIUS +
  ",0";

/**
 * SVG path for drawing the rounded top-right corner.
 * @const
 */
Blockly.BlockSvg.TOP_RIGHT_CORNER =
  "a " +
  Blockly.BlockSvg.CORNER_RADIUS +
  "," +
  Blockly.BlockSvg.CORNER_RADIUS +
  " 0 0,1 " +
  Blockly.BlockSvg.CORNER_RADIUS +
  "," +
  Blockly.BlockSvg.CORNER_RADIUS;

/**
 * SVG path for drawing the rounded bottom-right corner.
 * @const
 */
Blockly.BlockSvg.BOTTOM_RIGHT_CORNER =
  " a " +
  Blockly.BlockSvg.CORNER_RADIUS +
  "," +
  Blockly.BlockSvg.CORNER_RADIUS +
  " 0 0,1 -" +
  Blockly.BlockSvg.CORNER_RADIUS +
  "," +
  Blockly.BlockSvg.CORNER_RADIUS;

/**
 * SVG path for drawing the rounded bottom-left corner.
 * @const
 */
Blockly.BlockSvg.BOTTOM_LEFT_CORNER =
  "a " +
  Blockly.BlockSvg.CORNER_RADIUS +
  "," +
  Blockly.BlockSvg.CORNER_RADIUS +
  " 0 0,1 -" +
  Blockly.BlockSvg.CORNER_RADIUS +
  ",-" +
  Blockly.BlockSvg.CORNER_RADIUS;

/**
 * SVG path for drawing the top-left corner of a statement input.
 * @const
 */
Blockly.BlockSvg.INNER_TOP_LEFT_CORNER =
  " a " +
  Blockly.BlockSvg.CORNER_RADIUS +
  "," +
  Blockly.BlockSvg.CORNER_RADIUS +
  " 0 0,0 -" +
  Blockly.BlockSvg.CORNER_RADIUS +
  "," +
  Blockly.BlockSvg.CORNER_RADIUS;

/**
 * SVG path for drawing the bottom-left corner of a statement input.
 * Includes the rounded inside corner.
 * @const
 */
Blockly.BlockSvg.INNER_BOTTOM_LEFT_CORNER =
  "a " +
  Blockly.BlockSvg.CORNER_RADIUS +
  "," +
  Blockly.BlockSvg.CORNER_RADIUS +
  " 0 0,0 " +
  Blockly.BlockSvg.CORNER_RADIUS +
  "," +
  Blockly.BlockSvg.CORNER_RADIUS;

/**
 * SVG path for an empty hexagonal input shape.
 * @const
 */
Blockly.BlockSvg.INPUT_SHAPE_HEXAGONAL =
  "M " +
  4 * Blockly.BlockSvg.GRID_UNIT +
  ",0 " +
  " h " +
  4 * Blockly.BlockSvg.GRID_UNIT +
  " l " +
  4 * Blockly.BlockSvg.GRID_UNIT +
  "," +
  4 * Blockly.BlockSvg.GRID_UNIT +
  " l " +
  -4 * Blockly.BlockSvg.GRID_UNIT +
  "," +
  4 * Blockly.BlockSvg.GRID_UNIT +
  " h " +
  -4 * Blockly.BlockSvg.GRID_UNIT +
  " l " +
  -4 * Blockly.BlockSvg.GRID_UNIT +
  "," +
  -4 * Blockly.BlockSvg.GRID_UNIT +
  " l " +
  4 * Blockly.BlockSvg.GRID_UNIT +
  "," +
  -4 * Blockly.BlockSvg.GRID_UNIT +
  " z";

/**
 * Width of empty boolean input shape.
 * @const
 */
Blockly.BlockSvg.INPUT_SHAPE_HEXAGONAL_WIDTH = 12 * Blockly.BlockSvg.GRID_UNIT;

/**
 * SVG path for an empty Object input shape.
 * @const
 */
Blockly.BlockSvg.INPUT_SHAPE_OBJECT =
  "M " +
  4 * Blockly.BlockSvg.GRID_UNIT +
  " 0 " +
  " c " +
  -3 * Blockly.BlockSvg.GRID_UNIT +
  " 0 " +
  -1.75 * Blockly.BlockSvg.GRID_UNIT +
  " " +
  3.5 * Blockly.BlockSvg.GRID_UNIT +
  " " +
  -4 * Blockly.BlockSvg.GRID_UNIT +
  " " +
  4 * Blockly.BlockSvg.GRID_UNIT +
  " c " +
  2.25 * Blockly.BlockSvg.GRID_UNIT +
  " " +
  0.5 * Blockly.BlockSvg.GRID_UNIT +
  " " +
  Blockly.BlockSvg.GRID_UNIT +
  " " +
  4 * Blockly.BlockSvg.GRID_UNIT +
  " " +
  4 * Blockly.BlockSvg.GRID_UNIT +
  " " +
  4 * Blockly.BlockSvg.GRID_UNIT +
  " h " +
  4 * Blockly.BlockSvg.GRID_UNIT +
  " c " +
  3 * Blockly.BlockSvg.GRID_UNIT +
  " 0 " +
  1.75 * Blockly.BlockSvg.GRID_UNIT +
  " " +
  -3.5 * Blockly.BlockSvg.GRID_UNIT +
  " " +
  4 * Blockly.BlockSvg.GRID_UNIT +
  " " +
  -4 * Blockly.BlockSvg.GRID_UNIT +
  " c " +
  -2.25 * Blockly.BlockSvg.GRID_UNIT +
  " " +
  -0.5 * Blockly.BlockSvg.GRID_UNIT +
  " " +
  -Blockly.BlockSvg.GRID_UNIT +
  " " +
  -4 * Blockly.BlockSvg.GRID_UNIT +
  " " +
  -4 * Blockly.BlockSvg.GRID_UNIT +
  " " +
  -4 * Blockly.BlockSvg.GRID_UNIT +
  " h " +
  -4 * Blockly.BlockSvg.GRID_UNIT +
  " z";

/**
 * Width of empty Object input shape.
 * @const
 */
Blockly.BlockSvg.INPUT_SHAPE_OBJECT_WIDTH = 12 * Blockly.BlockSvg.GRID_UNIT;

/**
 * SVG path for an empty square input shape.
 * @const
 */
Blockly.BlockSvg.INPUT_SHAPE_SQUARE =
  Blockly.BlockSvg.TOP_LEFT_CORNER_START +
  Blockly.BlockSvg.TOP_LEFT_CORNER +
  " h " +
  (12 * Blockly.BlockSvg.GRID_UNIT - 2 * Blockly.BlockSvg.CORNER_RADIUS) +
  Blockly.BlockSvg.TOP_RIGHT_CORNER +
  " v " +
  (8 * Blockly.BlockSvg.GRID_UNIT - 2 * Blockly.BlockSvg.CORNER_RADIUS) +
  Blockly.BlockSvg.BOTTOM_RIGHT_CORNER +
  " h " +
  (-12 * Blockly.BlockSvg.GRID_UNIT + 2 * Blockly.BlockSvg.CORNER_RADIUS) +
  Blockly.BlockSvg.BOTTOM_LEFT_CORNER +
  " z";

/**
 * Width of empty square input shape.
 * @const
 */
Blockly.BlockSvg.INPUT_SHAPE_SQUARE_WIDTH = 12 * Blockly.BlockSvg.GRID_UNIT;

/**
 * SVG path for an empty round input shape.
 * @const
 */

Blockly.BlockSvg.INPUT_SHAPE_ROUND =
  "M " +
  4 * Blockly.BlockSvg.GRID_UNIT +
  ",0" +
  " h " +
  4 * Blockly.BlockSvg.GRID_UNIT +
  " a " +
  4 * Blockly.BlockSvg.GRID_UNIT +
  " " +
  4 * Blockly.BlockSvg.GRID_UNIT +
  " 0 0 1 0 " +
  8 * Blockly.BlockSvg.GRID_UNIT +
  " h " +
  -4 * Blockly.BlockSvg.GRID_UNIT +
  " a " +
  4 * Blockly.BlockSvg.GRID_UNIT +
  " " +
  4 * Blockly.BlockSvg.GRID_UNIT +
  " 0 0 1 0 -" +
  8 * Blockly.BlockSvg.GRID_UNIT +
  " z";

/**
 * Width of empty round input shape.
 * @const
 */
Blockly.BlockSvg.INPUT_SHAPE_ROUND_WIDTH = 12 * Blockly.BlockSvg.GRID_UNIT;

/**
 * Reserved width of an auto-generated custom input shape.
 * @const
 */
Blockly.BlockSvg.INPUT_SHAPE_CUSTOM_WIDTH = 12 * Blockly.BlockSvg.GRID_UNIT;

/**
 * Height of empty input shape.
 * @const
 */
Blockly.BlockSvg.INPUT_SHAPE_HEIGHT = 8 * Blockly.BlockSvg.GRID_UNIT;

/**
 * Height of user inputs
 * @const
 */
Blockly.BlockSvg.FIELD_HEIGHT = 8 * Blockly.BlockSvg.GRID_UNIT;

/**
 * Width of user inputs
 * @const
 */
Blockly.BlockSvg.FIELD_WIDTH = 6 * Blockly.BlockSvg.GRID_UNIT;

/**
 * Editable field padding (left/right of the text).
 * @const
 */
Blockly.BlockSvg.EDITABLE_FIELD_PADDING = 6;

/**
 * Square box field padding (left/right of the text).
 * @const
 */
Blockly.BlockSvg.BOX_FIELD_PADDING = 2 * Blockly.BlockSvg.GRID_UNIT;

/**
 * Drop-down arrow padding.
 * @const
 */
Blockly.BlockSvg.DROPDOWN_ARROW_PADDING = 2 * Blockly.BlockSvg.GRID_UNIT;

/**
 * Minimum width of user inputs during editing
 * @const
 */
Blockly.BlockSvg.FIELD_WIDTH_MIN_EDIT = 8 * Blockly.BlockSvg.GRID_UNIT;

/**
 * Maximum width of user inputs during editing
 * @const
 */
Blockly.BlockSvg.FIELD_WIDTH_MAX_EDIT = Infinity;

/**
 * Maximum height of user inputs during editing
 * @const
 */
Blockly.BlockSvg.FIELD_HEIGHT_MAX_EDIT = Blockly.BlockSvg.FIELD_HEIGHT;

/**
 * Top padding of user inputs
 * @const
 */
Blockly.BlockSvg.FIELD_TOP_PADDING = 0.5 * Blockly.BlockSvg.GRID_UNIT;

/**
 * Corner radius of number inputs
 * @const
 */
Blockly.BlockSvg.NUMBER_FIELD_CORNER_RADIUS = 4 * Blockly.BlockSvg.GRID_UNIT;

/**
 * Corner radius of text inputs
 * @const
 */
Blockly.BlockSvg.TEXT_FIELD_CORNER_RADIUS = 1 * Blockly.BlockSvg.GRID_UNIT;

/**
 * Default radius for a field, in px.
 * @const
 */
Blockly.BlockSvg.FIELD_DEFAULT_CORNER_RADIUS = 4 * Blockly.BlockSvg.GRID_UNIT;

/**
 * Max text display length for a field (per-horizontal/vertical)
 * @const
 */
Blockly.BlockSvg.MAX_DISPLAY_LENGTH = Infinity;

/**
 * Minimum X of inputs and fields for blocks with a previous connection.
 * Ensures that inputs will not overlap with the top notch of blocks.
 * @const
 */
Blockly.BlockSvg.INPUT_AND_FIELD_MIN_X = 12 * Blockly.BlockSvg.GRID_UNIT;

/**
 * Vertical padding around inline elements.
 * @const
 */
Blockly.BlockSvg.INLINE_PADDING_Y = 1 * Blockly.BlockSvg.GRID_UNIT;

/**
 * Point size of text field before animation. Must match size in CSS.
 * See implementation in field_textinput.
 */
Blockly.BlockSvg.FIELD_TEXTINPUT_FONTSIZE_INITIAL = 12;

/**
 * Point size of text field after animation.
 * See implementation in field_textinput.
 */
Blockly.BlockSvg.FIELD_TEXTINPUT_FONTSIZE_FINAL = 12;

/**
 * Whether text fields are allowed to expand past their truncated block size.
 * @const{boolean}
 */
Blockly.BlockSvg.FIELD_TEXTINPUT_EXPAND_PAST_TRUNCATION = false;

/**
 * Whether text fields should animate their positioning.
 * @const{boolean}
 */
Blockly.BlockSvg.FIELD_TEXTINPUT_ANIMATE_POSITIONING = false;

/**
 * Map of output/input shapes and the amount they should cause a block to be padded.
 * Outer key is the outer shape, inner key is the inner shape.
 * When a block with the outer shape contains an input block with the inner shape
 * on its left or right edge, that side is extended by the padding specified.
 * See also: `Blockly.BlockSvg.computeOutputPadding_`.
 */
Blockly.BlockSvg.SHAPE_IN_SHAPE_PADDING = {
  1: {
    // Outer shape: hexagon.
    0: 5 * Blockly.BlockSvg.GRID_UNIT, // Field in hexagon.
    1: 2 * Blockly.BlockSvg.GRID_UNIT, // Hexagon in hexagon.
    2: 5 * Blockly.BlockSvg.GRID_UNIT, // Round in hexagon.
    3: 5 * Blockly.BlockSvg.GRID_UNIT, // Square in hexagon.
    4: 3 * Blockly.BlockSvg.GRID_UNIT, // Object in hexagon.
  },
  2: {
    // Outer shape: round.
    0: 3 * Blockly.BlockSvg.GRID_UNIT, // Field in round.
    1: 3 * Blockly.BlockSvg.GRID_UNIT, // Hexagon in round.
    2: 1 * Blockly.BlockSvg.GRID_UNIT, // Round in round.
    3: 4 * Blockly.BlockSvg.GRID_UNIT, // Square in round.
    4: 2 * Blockly.BlockSvg.GRID_UNIT, // Object in round.
  },
  3: {
    // Outer shape: square.
    0: 2 * Blockly.BlockSvg.GRID_UNIT, // Field in square.
    1: 2 * Blockly.BlockSvg.GRID_UNIT, // Hexagon in square.
    2: 2 * Blockly.BlockSvg.GRID_UNIT, // Round in square.
    3: 2 * Blockly.BlockSvg.GRID_UNIT, // Square in square.
    4: 2 * Blockly.BlockSvg.GRID_UNIT, // Object in square.
  },
  4: {
    // Outer shape: object.
    0: 5 * Blockly.BlockSvg.GRID_UNIT, // Field in object.
    1: 4 * Blockly.BlockSvg.GRID_UNIT, // Hexagon in object.
    2: 5 * Blockly.BlockSvg.GRID_UNIT, // Round in object.
    3: 5 * Blockly.BlockSvg.GRID_UNIT, // Square in object.
    4: 3 * Blockly.BlockSvg.GRID_UNIT, // Object in object.
  },
};

/**
 * Corner radius of the hat on the define block.
 * @const
 */
Blockly.BlockSvg.DEFINE_HAT_CORNER_RADIUS = 5 * Blockly.BlockSvg.GRID_UNIT;

/**
 * SVG path for drawing the rounded top-left corner.
 * @const
 */
Blockly.BlockSvg.TOP_LEFT_CORNER_DEFINE_HAT =
  "a " +
  Blockly.BlockSvg.DEFINE_HAT_CORNER_RADIUS +
  "," +
  Blockly.BlockSvg.DEFINE_HAT_CORNER_RADIUS +
  " 0 0,1 " +
  Blockly.BlockSvg.DEFINE_HAT_CORNER_RADIUS +
  ",-" +
  Blockly.BlockSvg.DEFINE_HAT_CORNER_RADIUS;

/**
 * SVG path for drawing the rounded top-left corner.
 * @const
 */
Blockly.BlockSvg.TOP_RIGHT_CORNER_DEFINE_HAT =
  "a " +
  Blockly.BlockSvg.DEFINE_HAT_CORNER_RADIUS +
  "," +
  Blockly.BlockSvg.DEFINE_HAT_CORNER_RADIUS +
  " 0 0,1 " +
  Blockly.BlockSvg.DEFINE_HAT_CORNER_RADIUS +
  "," +
  Blockly.BlockSvg.DEFINE_HAT_CORNER_RADIUS;

/**
 * Padding on the right side of the internal block on the define block.
 * @const
 */
Blockly.BlockSvg.DEFINE_BLOCK_PADDING_RIGHT = 2 * Blockly.BlockSvg.GRID_UNIT;

/**
 * Change the colour of a block.
 */
Blockly.BlockSvg.prototype.updateColour = function () {
  let fillColour, input, field;
  let strokeColour = this.getColourTertiary();
  const renderShadowed =
    !this.canDuplicateOnDrag() &&
    this.isShadow() &&
    !Blockly.scratchBlocksUtils.isShadowArgumentReporter(this);

  if (renderShadowed && this.parentBlock_) {
    // Pull shadow block stroke colour from parent block's tertiary if possible.
    strokeColour = this.parentBlock_.getColourTertiary();
    // Special case: if we contain a colour field, set to a special stroke colour.
    if (
      this.inputList[0] &&
      this.inputList[0].fieldRow[0] &&
      ((Blockly.FieldColour &&
        this.inputList[0].fieldRow[0] instanceof Blockly.FieldColour) ||
        this.inputList[0].fieldRow[0] instanceof Blockly.FieldColourSlider)
    ) {
      strokeColour = Blockly.Colours.colourPickerStroke;
    }
  }

  // Render block stroke
  this.svgPath_.setAttribute("stroke", strokeColour);

  // Render block fill
  if (renderShadowed) {
    let ownLook = false;
    if (renderShadowed) {
      let fieldCount = 0;
      let onlyField = null;
      for (const input of this.inputList) {
        fieldCount += input.fieldRow.length;
        if (input.fieldRow.length > 0) onlyField = input.fieldRow[0];
      }

      if (fieldCount === 1) {
        ownLook = !(onlyField instanceof Blockly.FieldDropdown);
      } else {
        ownLook = false;
      }
    }

    if (renderShadowed && this.parentBlock_ && !ownLook) {
      fillColour = this.parentBlock_.getColourSecondary();
    } else if (this.getShadowColour()) {
      fillColour = this.getShadowColour();
    } else {
      fillColour = this.getColourSecondary();
    }
  } else {
    fillColour = this.getColour();
  }
  if (this.isGlowingBlock_) {
    fillColour = goog.color.rgbArrayToHex(
      goog.color.blend([255, 255, 255], goog.color.hexToRgb(this.getColour()), 0.4)
    );
  }

  this.svgPath_.setAttribute("fill", fillColour);

  // Render opacity
  this.svgPath_.setAttribute("fill-opacity", this.getOpacity());

  // Update colours of input shapes.
  for (let i = 0; (input = this.inputList[i]); i++) {
    if (input.outlinePath) {
      input.outlinePath.setAttribute("fill", this.getColourTertiary());
    }
    if (input.connection) {
      const childBlock = input.connection.targetBlock();
      if (childBlock && childBlock.isShadow() && childBlock.rendered) {
        childBlock.updateColour();
      }
    }
  }

  // Render icon(s) if applicable
  const icons = this.getIcons();
  for (let i = 0; i < icons.length; i++) {
    icons[i].updateColour();
  }

  // Use dark label text when the block is bright enough that white
  // text would be hard to read.
  let labelContrastThreshold = Blockly.LABEL_CONTRAST_THRESHOLD;
  if (labelContrastThreshold === null || labelContrastThreshold === void 0) {
    labelContrastThreshold = 190;
  }
  if (Blockly.BlockSvg.Themes.current === Blockly.BlockSvg.Themes.HIGH_CONTRAST) {
    labelContrastThreshold /= 2;
  }
  const darkText = !Blockly.SystemColourPicker.isDark(
    fillColour,
    labelContrastThreshold
  );

  // Bump every dropdown to change its colour.
  for (let x = 0; (input = this.inputList[x]); x++) {
    for (let y = 0; (field = input.fieldRow[y]); y++) {
      if (field instanceof Blockly.FieldLabel && field.getSvgRoot()) {
        if (darkText) {
          Blockly.utils.addClass(field.getSvgRoot(), "blocklyTextDark");
        } else {
          Blockly.utils.removeClass(field.getSvgRoot(), "blocklyTextDark");
        }
      }
      // We can't do instance of Blockly.FieldDropdown because it
      // causes a compilation error, so let's just do this for now.
      if (field.textElement_) {
        if (darkText) {
          Blockly.utils.addClass(field.textElement_, "blocklyTextDark");
          if (field.arrow_) {
            field.arrow_.setAttributeNS(
              "http://www.w3.org/1999/xlink",
              "xlink:href",
              Blockly.mainWorkspace.options.pathToMedia +
                (darkText ? "dropdown-arrow-dark.svg" : "dropdown-arrow.svg")
            );
          }
        } else {
          Blockly.utils.removeClass(field.textElement_, "blocklyTextDark");
        }
      }
      if (field.box_) {
        field.box_.setAttribute("stroke", this.getColourTertiary());
      }
      if (field.updateColour) {
        field.updateColour();
      }
      field.setText(null);
    }
  }
};

/**
 * Visual effect to show that if the dragging block is dropped, this block will
 * be replaced.  If a shadow block it will disappear.  Otherwise it will bump.
 * @param {boolean} add True if highlighting should be added.
 */
Blockly.BlockSvg.prototype.highlightForReplacement = function (add) {
  if (add) {
    const replacementGlowFilterId =
      this.workspace.options.replacementGlowFilterId ||
      "blocklyReplacementGlowFilter";
    this.svgPath_.setAttribute(
      "filter",
      "url(#" + replacementGlowFilterId + ")"
    );
    Blockly.utils.addClass(
      /** @type {!Element} */ (this.svgGroup_),
      "blocklyReplaceable"
    );
  } else {
    this.svgPath_.removeAttribute("filter");
    Blockly.utils.removeClass(
      /** @type {!Element} */ (this.svgGroup_),
      "blocklyReplaceable"
    );
  }
};

/**
 * Visual effect to show that if the dragging block is dropped it will connect
 * to this input.
 * @param {Blockly.Connection} conn The connection on the input to highlight.
 * @param {boolean} add True if highlighting should be added.
 */
Blockly.BlockSvg.prototype.highlightShapeForInput = function (conn, add) {
  const input = this.getInputWithConnection(conn);
  if (!input) {
    throw "No input found for the connection";
  }
  if (!input.outlinePath) {
    return;
  }
  if (add) {
    if (input.extendableArrayField) {
      input.outlinePath.setAttribute("style", "visibility: visible");
    }
    const replacementGlowFilterId =
      this.workspace.options.replacementGlowFilterId ||
      "blocklyReplacementGlowFilter";
    input.outlinePath.setAttribute(
      "filter",
      "url(#" + replacementGlowFilterId + ")"
    );
    Blockly.utils.addClass(
      /** @type {!Element} */ (this.svgGroup_),
      "blocklyReplaceable"
    );
  } else {
    input.outlinePath.removeAttribute("filter");
    if (input.extendableArrayField) {
      input.outlinePath.setAttribute("style", "visibility: hidden");
    }
    Blockly.utils.removeClass(
      /** @type {!Element} */ (this.svgGroup_),
      "blocklyReplaceable"
    );
  }
};

/**
 * Returns a bounding box describing the dimensions of this block
 * and any blocks stacked below it.
 * @return {!{height: number, width: number}} Object with height and width properties.
 */
Blockly.BlockSvg.prototype.getHeightWidth = function () {
  let height = this.height;
  let width = this.width;
  // Recursively add size of subsequent blocks.
  const nextBlock = this.getNextBlock();
  if (nextBlock) {
    const nextHeightWidth = nextBlock.getHeightWidth();
    height += nextHeightWidth.height;
    height -= Blockly.BlockSvg.NOTCH_HEIGHT; // Exclude height of connected notch.
    width = Math.max(width, nextHeightWidth.width);
  }
  return { height: height, width: width };
};

/**
 * Render the block.
 * Lays out and reflows a block based on its contents and settings.
 * @param {boolean=} opt_bubble If false, just render this block.
 *   If true, also render block's parent, grandparent, etc.  Defaults to true.
 */
Blockly.BlockSvg.prototype.render = function (opt_bubble) {
  Blockly.Field.startCache();
  this.rendered = true;

  let cursorX = Blockly.BlockSvg.SEP_SPACE_X;
  if (this.RTL) {
    cursorX = -cursorX;
  }
  // Move the icons into position.
  const icons = this.getIcons();
  let scratchCommentIcon = null;
  for (let i = 0; i < icons.length; i++) {
    if (icons[i] instanceof Blockly.ScratchBlockComment) {
      // Don't render scratch block comment icon until
      // after the inputs
      scratchCommentIcon = icons[i];
    } else {
      cursorX = icons[i].renderIcon(cursorX);
    }
  }
  cursorX += this.RTL
    ? Blockly.BlockSvg.SEP_SPACE_X
    : -Blockly.BlockSvg.SEP_SPACE_X;
  // If there are no icons, cursorX will be 0, otherwise it will be the
  // width that the first label needs to move over by.

  // If this is an extension reporter block, add a horizontal offset.
  if (this.isScratchExtension && this.shouldRenderOutputShape()) {
    cursorX += this.RTL
      ? -Blockly.BlockSvg.GRID_UNIT
      : Blockly.BlockSvg.GRID_UNIT;
  }

  const inputRows = this.renderCompute_(cursorX);
  this.renderDraw_(cursorX, inputRows);
  this.renderMoveConnections_();

  this.renderClassify_();

  // Position the Scratch Block Comment Icon at the end of the block
  if (scratchCommentIcon) {
    const iconX = this.RTL ? -inputRows.rightEdge : inputRows.rightEdge;
    const inputMarginY = inputRows[0].height / 2;
    scratchCommentIcon.renderIcon(iconX, inputMarginY);
  }

  if (opt_bubble !== false) {
    // Render all blocks above this one (propagate a reflow).
    const parentBlock = this.getParent();
    if (parentBlock) {
      parentBlock.render(true);
    } else {
      // Top-most block.  Fire an event to allow scrollbars to resize.
      Blockly.resizeSvgContents(this.workspace);
    }
  }
  Blockly.Field.stopCache();

  this.updateIntersectionObserver();
  if (
    (opt_bubble === false || !this.getParent()) &&
    this.workspace.isStackSelected &&
    this.workspace.isStackSelected(this)
  ) {
    const root = this.getRootBlock();
    this.workspace.setStackSelectionStyle_(root, true);
  }
  if (
    (opt_bubble === false || !this.getParent()) &&
    this.workspace.hasIndividualSelectionInStack &&
    this.workspace.hasIndividualSelectionInStack(this)
  ) {
    this.workspace.updateIndividualSelectionOutlines_();
  }
};

/**
 * Render a list of fields starting at the specified location.
 * @param {!Array.<!Blockly.Field>} fieldList List of fields.
 * @param {number} cursorX X-coordinate to start the fields.
 * @param {number} cursorY Y-coordinate around which fields are centered.
 * @return {number} X-coordinate of the end of the field row (plus a gap).
 * @private
 */
Blockly.BlockSvg.prototype.renderFields_ = function (
  fieldList,
  cursorX,
  cursorY
) {
  let field, translateX, translateY;
  if (this.RTL) {
    cursorX = -cursorX;
  }
  for (let t = 0; (field = fieldList[t]); t++) {
    const root = field.getSvgRoot();
    if (!root) {
      continue;
    }
    // In blocks with a notch, fields should be bumped to a min X,
    // to avoid overlapping with the notch. Label and image fields are
    // excluded.
    if (
      this.previousConnection &&
      !(field instanceof Blockly.FieldLabel) &&
      !(field instanceof Blockly.FieldImage) &&
      !(field instanceof Blockly.FieldExtendable)
    ) {
      cursorX = this.RTL
        ? Math.min(cursorX, -Blockly.BlockSvg.INPUT_AND_FIELD_MIN_X)
        : Math.max(cursorX, Blockly.BlockSvg.INPUT_AND_FIELD_MIN_X);
    }
    // Offset the field upward by half its height.
    // This vertically centers the fields around cursorY.
    let yOffset = -field.getSize().height / 2;

    // If this is an extension block, and this field is the first field, and
    // it is an image field, and this block has a previous connection, bump
    // the image down by one grid unit to align it vertically.
    if (
      this.isScratchExtension &&
      field === this.inputList[0].fieldRow[0] &&
      field instanceof Blockly.FieldImage &&
      this.previousConnection
    ) {
      yOffset += Blockly.BlockSvg.GRID_UNIT;
    }

    // If this is an extension hat block, adjust the height of the vertical
    // separator without adjusting the field height. The effect is to move
    // the bottom end of the line up one grid unit.
    if (
      this.isScratchExtension &&
      !this.previousConnection &&
      this.nextConnection &&
      field instanceof Blockly.FieldVerticalSeparator
    ) {
      field.setLineHeight(
        Blockly.BlockSvg.ICON_SEPARATOR_HEIGHT - Blockly.BlockSvg.GRID_UNIT
      );
    }

    let scale = "";
    if (this.RTL) {
      cursorX -= field.renderSep + field.renderWidth;
      translateX = cursorX;
      translateY = cursorY + yOffset;
      if (field.renderWidth) {
        cursorX -= Blockly.BlockSvg.SEP_SPACE_X;
      }
    } else {
      translateX = cursorX + field.renderSep;
      translateY = cursorY + yOffset;
      if (field.renderWidth) {
        cursorX +=
          field.renderSep + field.renderWidth + Blockly.BlockSvg.SEP_SPACE_X;
      }
    }
    if (
      this.RTL &&
      ((field instanceof Blockly.FieldImage && field.getFlipRTL()) ||
        field instanceof Blockly.FieldExtendable)
    ) {
      scale = "scale(-1 1)";
      translateX += field.renderWidth;
    }
    root.setAttribute(
      "transform",
      "translate(" + translateX + ", " + translateY + ") " + scale
    );

    // Fields are invisible on insertion marker.
    if (this.isInsertionMarker()) {
      root.setAttribute("display", "none");
    }
  }
  return this.RTL ? -cursorX : cursorX;
};

/**
 * Computes the height and widths for each row and field.
 * @param {number} iconWidth Offset of first row due to icons.
 * @return {!Array.<!Array.<!Object>>} 2D array of objects, each containing
 *     position information.
 * @private
 */
Blockly.BlockSvg.prototype.renderCompute_ = function (iconWidth) {
  let input, row, linkedBlock, field;
  const inputList = this.inputList;
  const inputRows = [];
  // Block will be drawn from 0 (left edge) to rightEdge, in px.
  inputRows.rightEdge = 0;
  // Drawn from 0 to bottomEdge vertically.
  inputRows.bottomEdge = 0;
  let fieldValueWidth = 0; // Width of longest external value field.
  let fieldStatementWidth = 0; // Width of longest statement field.
  let hasValue = false;
  let hasStatement = false;
  let hasDummy = false;
  let lastType = undefined;

  // Previously created row, for special-casing row heights on C- and E- shaped blocks.
  let previousRow;
  for (let i = 0; (input = inputList[i]); i++) {
    if (!input.isVisible()) {
      continue;
    }
    const isSecondInputOnProcedure =
      this.type == "procedures_definition" &&
      lastType &&
      lastType == Blockly.NEXT_STATEMENT;

    // Don't create a new row for the second dummy input on a procedure block.
    // See github.com/LLK/scratch-blocks/issues/1658
    // In all other cases, statement and value inputs catch all preceding dummy
    // inputs, and cause a line break before following inputs.
    if (
      input.isNewRow == undefined
        ? !isSecondInputOnProcedure &&
          (!lastType ||
            lastType == Blockly.NEXT_STATEMENT ||
            input.type == Blockly.NEXT_STATEMENT)
        : input.isNewRow
    ) {
      lastType = input.type;
      row = this.createRowForInput_(input);
      inputRows.push(row);
    } else {
      row = inputRows[inputRows.length - 1];
    }
    row.push(input);

    // Compute minimum dimensions for this input.
    input.renderHeight = this.computeInputHeight_(input, row, previousRow);
    input.renderWidth = this.computeInputWidth_(input);

    // If the input is a statement input, determine if a notch
    // should be drawn at the inner bottom of the C.
    row.statementNotchAtBottom = true;
    if (input.connection && input.connection.type === Blockly.NEXT_STATEMENT) {
      linkedBlock = input.connection.targetBlock();
      if (linkedBlock && !linkedBlock.lastConnectionInStack()) {
        row.statementNotchAtBottom = false;
      }
    }

    // Expand input size.
    if (input.connection) {
      linkedBlock = input.connection.targetBlock();
      let paddedHeight = 0;
      let paddedWidth = 0;
      if (linkedBlock) {
        // A block is connected to the input - use its size.
        const bBox = linkedBlock.getHeightWidth();
        paddedHeight = bBox.height;
        paddedWidth = bBox.width;
      } else {
        // No block connected - use the size of the rendered empty input shape.
        paddedHeight = Blockly.BlockSvg.INPUT_SHAPE_HEIGHT;
      }
      if (input.connection.type === Blockly.INPUT_VALUE) {
        paddedHeight += 2 * Blockly.BlockSvg.INLINE_PADDING_Y;
      }
      if (input.connection.type === Blockly.NEXT_STATEMENT) {
        // Subtract height of notch, only if the last block in the stack has a next connection.
        if (row.statementNotchAtBottom) {
          paddedHeight -= Blockly.BlockSvg.NOTCH_HEIGHT;
        }
      }
      input.renderHeight = Math.max(input.renderHeight, paddedHeight);
      input.renderWidth = Math.max(input.renderWidth, paddedWidth);
      if (input.extendableArrayField && !linkedBlock) {
        input.renderWidth = 0;
      }
    }
    row.height = Math.max(row.height, input.renderHeight);
    input.fieldWidth = 0;
    if (inputRows.length == 1) {
      // The first row gets shifted to accommodate any icons.
      input.fieldWidth += this.RTL ? -iconWidth : iconWidth;
    }
    let previousFieldEditable = false;
    for (let j = 0; (field = input.fieldRow[j]); j++) {
      if (j != 0) {
        input.fieldWidth += Blockly.BlockSvg.SEP_SPACE_X;
      }
      // Get the dimensions of the field.
      const fieldSize = field.getSize();
      field.renderWidth = fieldSize.width;
      field.renderSep =
        previousFieldEditable && field.EDITABLE
          ? Blockly.BlockSvg.SEP_SPACE_X
          : 0;
      // See github.com/LLK/scratch-blocks/issues/1658
      if (!isSecondInputOnProcedure) {
        input.fieldWidth += field.renderWidth + field.renderSep;
      }
      let fieldHeight = fieldSize.height;
      // Direct multiline fields draw their own white input box. Give that box
      // the same vertical breathing room that connected value inputs receive.
      // Shadow text blocks already get padding from their input connection.
      if (!this.isShadow() && field.isMultiline && field.isMultiline()) {
        fieldHeight += 2 * Blockly.BlockSvg.INLINE_PADDING_Y;
      }
      row.height = Math.max(row.height, fieldHeight);
      previousFieldEditable = field.EDITABLE;
    }

    if (row.type != Blockly.BlockSvg.INLINE) {
      if (row.type == Blockly.NEXT_STATEMENT) {
        hasStatement = true;
        fieldStatementWidth = Math.max(fieldStatementWidth, input.fieldWidth);
      } else {
        if (row.type == Blockly.INPUT_VALUE) {
          hasValue = true;
        } else if (row.type == Blockly.DUMMY_INPUT) {
          hasDummy = true;
        }
        fieldValueWidth = Math.max(fieldValueWidth, input.fieldWidth);
      }
    }
    previousRow = row;
  }
  // Compute padding for output blocks.
  // Data is attached to the row.
  this.computeOutputPadding_(inputRows);

  // Dynamic padding for multi-row hexagonal and object outputs.
  const shape = this.getOutputShape();
  const shapeDef = Blockly.BlockShapes.resolve(shape);
  if (
    this.shouldRenderOutputShape() &&
    (shape === Blockly.OUTPUT_SHAPE_HEXAGONAL ||
      shape === Blockly.OUTPUT_SHAPE_OBJECT ||
      !!shapeDef)
  ) {
    if (inputRows.length > 1) {
      // Calculate the same effective height used later to draw the output
      // edge. Statement rows gain an extra separator below the final branch
      // and between consecutive branches. Omitting those separators here
      // makes the field/input padding increasingly too small as branches are
      // added, while the hexagonal/object edge continues to grow.
      let totalHeight = 0;
      for (let k = 0; k < inputRows.length; k++) {
        totalHeight += inputRows[k].height;
        if (
          this.type != Blockly.PROCEDURES_DEFINITION_BLOCK_TYPE &&
          inputRows[k].type == Blockly.NEXT_STATEMENT &&
          (k == inputRows.length - 1 ||
            inputRows[k + 1].type == Blockly.NEXT_STATEMENT)
        ) {
          totalHeight += Blockly.BlockSvg.EXTRA_STATEMENT_ROW_Y;
        }
      }

      const h = totalHeight;
      let w = h / 2;
      if (shapeDef && typeof shapeDef.edgeWidth === "function") {
        w = shapeDef.edgeWidth(totalHeight);
      }
      // renderDrawRight_ adds the reporter corner inset separately. Keep the
      // remaining padding equal to the statement edge so first-row fields and
      // statement sockets start on exactly the same horizontal guide.
      const safetyPadding =
        Blockly.BlockSvg.STATEMENT_INPUT_EDGE_WIDTH -
        Blockly.BlockSvg.MAX_REPORTER_CORNER_RADIUS;

      for (let i = 0; i < inputRows.length; i++) {
        row = inputRows[i];
        const offsetFromCenter = w;
        row.paddingStart = Math.max(
          row.paddingStart,
          offsetFromCenter + safetyPadding
        );
        row.paddingEnd = Math.max(
          row.paddingEnd,
          offsetFromCenter + safetyPadding
        );
      }
    }
  }

  // Compute the statement edge.
  // This is the width of a block where statements are nested.
  inputRows.statementEdge =
    Blockly.BlockSvg.STATEMENT_INPUT_EDGE_WIDTH + fieldStatementWidth;

  // Compute the preferred right edge.
  inputRows.rightEdge = this.computeRightEdge_(
    inputRows.rightEdge,
    hasStatement
  );

  // Bottom edge is sum of row heights
  for (let i = 0; i < inputRows.length; i++) {
    inputRows.bottomEdge += inputRows[i].height;
  }

  inputRows.hasValue = hasValue;
  inputRows.hasStatement = hasStatement;
  inputRows.hasDummy = hasDummy;
  return inputRows;
};

/**
 * Compute the minimum width of this input based on the connection type and
 * outputs.
 * @param {!Blockly.Input} input The input to measure.
 * @return {number} the computed width of this input.
 * @private
 */
Blockly.BlockSvg.prototype.computeInputWidth_ = function (input) {
  // Empty input shape widths.
  if (
    input.type == Blockly.INPUT_VALUE &&
    (!input.connection || !input.connection.isConnected())
  ) {
    const inputShape = input.connection.getOutputShape();
    const shapeDef = Blockly.BlockShapes.resolve(inputShape);
    if (shapeDef && typeof shapeDef.inputShape === "function") {
      const custom = shapeDef.inputShape();
      if (custom && typeof custom.width === "number") {
        return custom.width;
      }
    }
    if (shapeDef) {
      const autoShape = Blockly.BlockSvg.getCustomInputShapeInfo_(shapeDef);
      if (autoShape) return autoShape.width;
    }
    switch (inputShape) {
      case Blockly.OUTPUT_SHAPE_SQUARE:
        return Blockly.BlockSvg.INPUT_SHAPE_SQUARE_WIDTH;
      case Blockly.OUTPUT_SHAPE_ROUND:
        return Blockly.BlockSvg.INPUT_SHAPE_ROUND_WIDTH;
      case Blockly.OUTPUT_SHAPE_HEXAGONAL:
        return Blockly.BlockSvg.INPUT_SHAPE_HEXAGONAL_WIDTH;
      case Blockly.OUTPUT_SHAPE_OBJECT:
        return Blockly.BlockSvg.INPUT_SHAPE_OBJECT_WIDTH;
      default:
        return 0;
    }
  } else {
    return 0;
  }
};

/**
 * Compute the minimum height of this input.
 * @param {!Blockly.Input} input The input to measure.
 * @param {!Object} row The row of the block that is currently being measured.
 * @param {!Object} previousRow The previous row of the block, which was just
 *     measured.
 * @return {number} the computed height of this input.
 * @private
 */
Blockly.BlockSvg.prototype.computeInputHeight_ = function (
  input,
  row,
  previousRow
) {
  if (
    this.inputList.length === 1 &&
    this.shouldRenderOutputShape() &&
    !this.canDuplicateOnDrag() &&
    this.isShadow() &&
    !Blockly.scratchBlocksUtils.isShadowArgumentReporter(this)
  ) {
    // "Lone" field blocks are smaller.
    return Blockly.BlockSvg.MIN_BLOCK_Y_SINGLE_FIELD_OUTPUT;
  } else if (this.shouldRenderOutputShape()) {
    // If this is an extension reporter block, make it taller.
    if (this.isScratchExtension) {
      return (
        Blockly.BlockSvg.MIN_BLOCK_Y_REPORTER + 2 * Blockly.BlockSvg.GRID_UNIT
      );
    }
    // All other reporters.
    return Blockly.BlockSvg.MIN_BLOCK_Y_REPORTER;
  } else if (row.type == Blockly.NEXT_STATEMENT) {
    // Statement input.
    return Blockly.BlockSvg.MIN_STATEMENT_INPUT_HEIGHT;
  } else if (previousRow && previousRow.type == Blockly.NEXT_STATEMENT) {
    // Extra row for below statement input.
    return Blockly.BlockSvg.EXTRA_STATEMENT_ROW_Y;
  } else {
    // If this is an extension block, and it has a previous connection,
    // make it taller.
    if (
      this.isScratchExtension &&
      this.previousConnection &&
      this.shouldRenderStatementShape()
    ) {
      return Blockly.BlockSvg.MIN_BLOCK_Y + 2 * Blockly.BlockSvg.GRID_UNIT;
    }
    // All other blocks.
    return Blockly.BlockSvg.MIN_BLOCK_Y;
  }
};

/**
 * Create a row for an input and associated fields.
 * @param {!Blockly.Input} input The input that the row is based on.
 * @return {!Object} The new row, with the correct type and default sizing info.
 */
Blockly.BlockSvg.prototype.createRowForInput_ = function (input) {
  // Create new row.
  const row = [];
  if (input.type != Blockly.NEXT_STATEMENT) {
    row.type = Blockly.BlockSvg.INLINE;
  } else {
    row.type = input.type;
  }
  row.height = 0;
  // Default padding for a block: same as separators between fields/inputs.
  row.paddingStart = Blockly.BlockSvg.SEP_SPACE_X;
  row.paddingEnd = Blockly.BlockSvg.SEP_SPACE_X;
  return row;
};

/**
 * Compute the preferred right edge of the block.
 * @param {number} curEdge The previously calculated right edge.
 * @param {boolean} hasStatement Whether this block has a statement input.
 * @return {number} The preferred right edge of the block.
 */
Blockly.BlockSvg.prototype.computeRightEdge_ = function (
  curEdge,
  hasStatement
) {
  let edge = curEdge;
  if (
    this.shouldRenderStatementShape() &&
    (this.previousConnection || this.nextConnection)
  ) {
    // Blocks with notches
    edge = Math.max(edge, Blockly.BlockSvg.MIN_BLOCK_X);
  } else if (this.shouldRenderOutputShape()) {
    if (
      !this.canDuplicateOnDrag() &&
      this.isShadow() &&
      !Blockly.scratchBlocksUtils.isShadowArgumentReporter(this)
    ) {
      // Single-fields
      edge = Math.max(edge, Blockly.BlockSvg.MIN_BLOCK_X_SHADOW_OUTPUT);
    } else {
      // Reporters
      edge = Math.max(edge, Blockly.BlockSvg.MIN_BLOCK_X_OUTPUT);
    }
  }
  if (hasStatement) {
    // Statement blocks (C- or E- shaped) have a longer minimum width.
    edge = Math.max(edge, Blockly.BlockSvg.MIN_BLOCK_X_WITH_STATEMENT);
  }

  // Ensure insertion markers are at least insertionMarkerMinWidth_ wide.
  if (this.insertionMarkerMinWidth_ > 0) {
    edge = Math.max(edge, this.insertionMarkerMinWidth_);
  }
  return edge;
};

/**
 * Determine the amount of nesting padding for custom block shapes.
 * @param {*} outer The outer shape value.
 * @param {*} inner The inner shape value.
 * @param {string} side 'left' or 'right'.
 * @return {number} The padding in px.
 * @private
 */
Blockly.BlockSvg.getShapeInShapePadding_ = function (outer, inner, side) {
  const outerDef = Blockly.BlockShapes.resolve(outer);
  if (outerDef && typeof outerDef.padding === "function") {
    const padding = outerDef.padding(inner);
    if (padding && typeof padding === "object") {
      return typeof padding[side] === "number" ? padding[side] : 0;
    }
    return padding;
  }
  if (typeof outer !== "number") {
    return Blockly.BlockSvg.SHAPE_IN_SHAPE_PADDING[Blockly.OUTPUT_SHAPE_SQUARE][
      Blockly.OUTPUT_SHAPE_SQUARE
    ];
  }
  const innerDef = Blockly.BlockShapes.resolve(inner);
  const innerKey =
    innerDef && typeof innerDef.num === "number" ? innerDef.num : inner;
  const table =
    Blockly.BlockSvg.SHAPE_IN_SHAPE_PADDING[outer] ||
    Blockly.BlockSvg.SHAPE_IN_SHAPE_PADDING[Blockly.OUTPUT_SHAPE_SQUARE];
  if (table && typeof table[innerKey] === "number") {
    return table[innerKey];
  }
  return Blockly.BlockSvg.SHAPE_IN_SHAPE_PADDING[Blockly.OUTPUT_SHAPE_SQUARE][
    Blockly.OUTPUT_SHAPE_SQUARE
  ];
};

/**
 * For a block with output,
 * determine start and end padding, based on connected inputs.
 * Padding will depend on the shape of the output, the shape of the input,
 * and possibly the size of the input.
 * @param {!Array.<!Array.<!Object>>} inputRows Partially calculated rows.
 */
Blockly.BlockSvg.prototype.computeOutputPadding_ = function (inputRows) {
  let inputConnection, deltaHeight;
  // Only apply to blocks with outputs and not single fields (shadows).
  if (
    !this.getOutputShape() ||
    !this.shouldRenderOutputShape() ||
    (!this.canDuplicateOnDrag() &&
      this.isShadow() &&
      !Blockly.scratchBlocksUtils.isShadowArgumentReporter(this))
  ) {
    return;
  }
  // Blocks with outputs must have single row to be padded.
  if (inputRows.length > 1) {
    return;
  }
  const row = inputRows[0];
  const shape = this.getOutputShape();
  // Reset any padding: it's about to be set.
  row.paddingStart = 0;
  row.paddingEnd = 0;
  // Start row padding: based on first input or first field.
  const firstInput = row[0];
  const firstField = firstInput.fieldRow[0];
  let otherShape;
  // In checking the left/start side, a field takes precedence over any input.
  // That's because a field will be rendered before any value input.
  if (firstField || !firstInput.connection) {
    otherShape = 0; // Field comes first in the row.
  } else {
    // Value input comes first in the row.
    inputConnection = firstInput.connection;
    if (!inputConnection.targetConnection) {
      // Not connected: use the drawn shape.
      otherShape = inputConnection.getOutputShape();
    } else {
      // Connected: use the connected block's output shape.
      otherShape = inputConnection.targetConnection
        .getSourceBlock()
        .getOutputShape();
    }
    // Special case for hexagonal output: if the connection is larger height
    // than a standard reporter, add some start padding.
    // https://github.com/LLK/scratch-blocks/issues/376
    if (
      shape == Blockly.OUTPUT_SHAPE_HEXAGONAL &&
      otherShape != Blockly.OUTPUT_SHAPE_HEXAGONAL
    ) {
      deltaHeight =
        firstInput.renderHeight - Blockly.BlockSvg.MIN_BLOCK_Y_REPORTER;
      // One grid unit per level of nesting.
      row.paddingStart += deltaHeight / 2;
    }
  }
  row.paddingStart += Blockly.BlockSvg.getShapeInShapePadding_(
    shape,
    otherShape,
    "left"
  );
  // End row padding: based on last input or last field.
  const lastInput = row[row.length - 1];
  // In checking the right/end side, any value input takes precedence over any field.
  // That's because fields are rendered before inputs...the last item
  // in the row will be an input, if one exists.
  if (lastInput.connection && lastInput.connection) {
    // Value input last in the row.
    inputConnection = lastInput.connection;
    if (!inputConnection.targetConnection) {
      // Not connected: use the drawn shape.
      otherShape = inputConnection.getOutputShape();
    } else {
      // Connected: use the connected block's output shape.
      otherShape = inputConnection.targetConnection
        .getSourceBlock()
        .getOutputShape();
    }
    // Special case for hexagonal output: if the connection is larger height
    // than a standard reporter, add some end padding.
    // https://github.com/LLK/scratch-blocks/issues/376
    if (
      shape == Blockly.OUTPUT_SHAPE_HEXAGONAL &&
      otherShape != Blockly.OUTPUT_SHAPE_HEXAGONAL
    ) {
      deltaHeight =
        lastInput.renderHeight - Blockly.BlockSvg.MIN_BLOCK_Y_REPORTER;
      // One grid unit per level of nesting.
      row.paddingEnd += deltaHeight / 2;
    }
  } else {
    // No input in this row - mark as field.
    otherShape = 0;
  }
  row.paddingEnd += Blockly.BlockSvg.getShapeInShapePadding_(
    shape,
    otherShape,
    "right"
  );
};

/**
 * Draw the path of the block.
 * Move the fields to the correct locations.
 * @param {number} iconWidth Offset of first row due to icons.
 * @param {!Array.<!Array.<!Object>>} inputRows 2D array of objects, each
 *     containing position information.
 * @private
 */
Blockly.BlockSvg.prototype.renderDraw_ = function (iconWidth, inputRows) {
  this.startHat_ = false;
  // Should the top left corners be rounded or square?
  // Currently, it is squared only if it's a hat.
  this.squareTopLeftCorner_ = false;
  if (
    !this.shouldRenderOutputShape() &&
    (!this.previousConnection || !this.shouldRenderStatementShape())
  ) {
    // No output or previous connection.
    this.squareTopLeftCorner_ = true;
    this.startHat_ = true;
    inputRows.rightEdge = Math.max(inputRows.rightEdge, 100);
  }

  // Amount of space to skip drawing the top and bottom,
  // to make room for the left and right to draw shapes (curves or angles).
  this.edgeShape_ = null;
  this.edgeShapeDef_ = null;
  this.edgeShapeWidth_ = 0;
  if (this.shouldRenderOutputShape()) {
    // The value of the output shape.
    const shape = this.getOutputShape();
    const shapeDef = Blockly.BlockShapes.resolve(shape);

    if (
      shape === Blockly.OUTPUT_SHAPE_HEXAGONAL ||
      shape === Blockly.OUTPUT_SHAPE_ROUND ||
      shape === Blockly.OUTPUT_SHAPE_OBJECT ||
      !!shapeDef
    ) {
      let estimatedHeight = inputRows.bottomEdge;
      if (this.type != Blockly.PROCEDURES_DEFINITION_BLOCK_TYPE) {
        for (let i = 0; i < inputRows.length; i++) {
          if (
            inputRows[i].type == Blockly.NEXT_STATEMENT &&
            (i == inputRows.length - 1 ||
              inputRows[i + 1].type == Blockly.NEXT_STATEMENT)
          ) {
            estimatedHeight += Blockly.BlockSvg.EXTRA_STATEMENT_ROW_Y;
          }
        }
      }
      if (shapeDef && typeof shapeDef.edgeWidth === "function") {
        // Custom shapes control their own edge width.
        this.edgeShapeWidth_ = shapeDef.edgeWidth(estimatedHeight);
      } else if (
        shape === Blockly.OUTPUT_SHAPE_HEXAGONAL ||
        shape === Blockly.OUTPUT_SHAPE_OBJECT
      ) {
        this.edgeShapeWidth_ = estimatedHeight / 2;
      } else {
        this.edgeShapeWidth_ = Math.min(
          estimatedHeight / 2,
          Blockly.BlockSvg.MAX_REPORTER_CORNER_RADIUS
        );
      }
      if (shape === Blockly.OUTPUT_SHAPE_ROUND) {
        this.edgeShapeWidth_ = Math.min(
          this.edgeShapeWidth_,
          inputRows.rightEdge / 2
        );
      }

      this.edgeShape_ = shape;
      this.edgeShapeDef_ = shapeDef;
      this.squareTopLeftCorner_ = true;
    }
  }

  // Assemble the block's path.
  const steps = [];

  this.renderDrawTop_(steps, inputRows.rightEdge);
  const cursorY = this.renderDrawRight_(steps, inputRows, iconWidth);
  this.renderDrawBottom_(steps, cursorY);
  this.renderDrawLeft_(steps);

  // fix collapsed inputs
  if (this.isCollapsed()) {
    this.svgGroup_
      .querySelectorAll(".blocklyInputOutline")
      .forEach((v) => v.setAttribute("style", "visibility: hidden"));
  }

  const pathString = steps.join(" ");
  this.svgPath_.setAttribute("d", pathString);

  if (this.RTL) {
    // Mirror the block's path.
    // This is awesome.
    this.svgPath_.setAttribute("transform", "scale(-1 1)");
  }
};

/**
 * Give the block an attribute 'data-shapes' that lists its shape[s], and an
 *     attribute 'data-category' with its category.
 * @private
 */
Blockly.BlockSvg.prototype.renderClassify_ = function () {
  let input;
  const shapes = [];

  if (this.shouldRenderOutputShape()) {
    if (this.isShadow_) {
      shapes.push("argument");
    } else {
      shapes.push("reporter");
    }
    if (this.edgeShape_ === Blockly.OUTPUT_SHAPE_HEXAGONAL) {
      shapes.push("boolean");
    } else if (this.edgeShape_ === Blockly.OUTPUT_SHAPE_ROUND) {
      shapes.push("round");
    } else if (this.edgeShape_ === Blockly.OUTPUT_SHAPE_OBJECT) {
      shapes.push("object");
    } else if (this.edgeShape_ === Blockly.OUTPUT_SHAPE_SQUARE) {
      shapes.push("square");
    } else if (this.edgeShapeDef_) {
      shapes.push("custom");
    }
  } else {
    // count the number of statement inputs
    const inputList = this.inputList;
    let statementCount = 0;
    for (let i = 0; (input = inputList[i]); i++) {
      if (
        input.connection &&
        input.connection.type === Blockly.NEXT_STATEMENT
      ) {
        statementCount++;
      }
    }

    if (statementCount) {
      shapes.push("c-block");
      shapes.push("c-" + statementCount);
    }
    if (this.startHat_) {
      shapes.push("hat"); // c-block+hats are possible (e.x. reprter procedures)
    } else if (!statementCount) {
      shapes.push("stack"); //only call it "stack" if it's not a c-block
    }
    if (!this.nextConnection || !this.shouldRenderStatementShape()) {
      shapes.push("end");
    }
  }

  this.svgGroup_.setAttribute("data-shapes", shapes.join(" "));

  if (this.getCategory()) {
    this.svgGroup_.setAttribute("data-category", this.getCategory());
  }
};

/**
 * Render the top edge of the block.
 * @param {!Array.<string>} steps Path of block outline.
 * @param {number} rightEdge Minimum width of block.
 * @private
 */
Blockly.BlockSvg.prototype.renderDrawTop_ = function (steps, rightEdge) {
  if (this.type == Blockly.PROCEDURES_DEFINITION_BLOCK_TYPE) {
    steps.push("m 0, 0");
    steps.push(Blockly.BlockSvg.TOP_LEFT_CORNER_DEFINE_HAT);
  } else {
    // Position the cursor at the top-left starting point.
    if (this.squareTopLeftCorner_) {
      steps.push("m 0,0");
      if (this.startHat_) {
        steps.push(Blockly.BlockSvg.START_HAT_PATH);
      }
      // Skip space for the output shape
      if (this.edgeShapeWidth_) {
        steps.push("m " + this.edgeShapeWidth_ + ",0");
      }
    } else {
      steps.push(Blockly.BlockSvg.TOP_LEFT_CORNER_START);
      // Top-left rounded corner.
      steps.push(Blockly.BlockSvg.TOP_LEFT_CORNER);
    }

    // Top edge.
    if (this.previousConnection && this.shouldRenderStatementShape()) {
      const notchOffset = this.isDualBlock() ? this.edgeShapeWidth_ : 0;
      // Space before the notch
      steps.push("H", notchOffset + Blockly.BlockSvg.NOTCH_START_PADDING);
      steps.push(Blockly.BlockSvg.NOTCH_PATH_LEFT);
      // Create previous block connection.
      const connectionX = this.RTL
        ? -(notchOffset + Blockly.BlockSvg.NOTCH_WIDTH)
        : notchOffset + Blockly.BlockSvg.NOTCH_WIDTH;
      this.previousConnection.setOffsetInBlock(connectionX, 0);
    }
  }
  this.width = rightEdge;
};

/**
 * Render the right edge of the block.
 * @param {!Array.<string>} steps Path of block outline.
 * @param {!Array.<!Array.<!Object>>} inputRows 2D array of objects, each
 *     containing position information.
 * @param {number} iconWidth Offset of first row due to icons.
 * @param {boolean} stupidBoolean Is the block a boolean?
 * @return {number} Height of block.
 * @private
 */
Blockly.BlockSvg.prototype.renderDrawRight_ = function (
  steps,
  inputRows,
  iconWidth
) {
  let row, input, fieldY, fieldX;
  let cursorX = 0;
  let cursorY = 0;
  let connectionX;
  let prevRowWidth = 0;
  const hasStatementInputs =
    this.edgeShape_ &&
    this.inputList.some(function (input) {
      return input.type === Blockly.NEXT_STATEMENT;
    });
  for (let y = 0; (row = inputRows[y]); y++) {
    cursorX = row.paddingStart;
    // For branched reporters, shift fields right to account for the edge shape
    // width on the left side of the block.
    if (hasStatementInputs) {
      cursorX += Math.min(
        Blockly.BlockSvg.MAX_REPORTER_CORNER_RADIUS,
        this.edgeShapeWidth_
      );
    }
    if (y == 0) {
      cursorX += this.RTL ? -iconWidth : iconWidth;
    }

    if (row.type == Blockly.BlockSvg.INLINE && !row[0].isNewRow) {
      // Inline inputs.
      for (let x = 0; (input = row[x]); x++) {
        // Align fields vertically within the row.
        // Moves the field to half of the row's height.
        // In renderFields_, the field is further centered
        // by its own rendered height.
        fieldY = cursorY + row.height / 2;

        fieldX = Blockly.BlockSvg.getAlignedCursor_(
          cursorX,
          input,
          inputRows.rightEdge
        );

        cursorX = this.renderFields_(input.fieldRow, fieldX, fieldY);
        if (input.type == Blockly.INPUT_VALUE) {
          // Create inline input connection.
          // In blocks with a notch, inputs should be bumped to a min X,
          // to avoid overlapping with the notch.
          if (this.previousConnection && this.shouldRenderStatementShape()) {
            cursorX = Math.max(cursorX, Blockly.BlockSvg.INPUT_AND_FIELD_MIN_X);
          }
          cursorX = this.renderValueInput_(
            input,
            fieldX,
            cursorX,
            cursorY,
            row.height
          );
        }
      }
      // Remove final separator and replace it with right-padding.
      cursorX -= Blockly.BlockSvg.SEP_SPACE_X;
      cursorX += row.paddingEnd;
      // Update right edge for all inputs, such that all rows
      // stretch to be at least the size of all previous rows.
      inputRows.rightEdge = Math.max(cursorX, inputRows.rightEdge);
      // Move to the right edge
      cursorX = Math.max(cursorX, inputRows.rightEdge);
      // Enforce minimum right edge for branched reporters to ensure
      // the block is wide enough for the edge shape and statement input.
      if (hasStatementInputs) {
        inputRows.rightEdge = Math.max(
          inputRows.rightEdge,
          Blockly.BlockSvg.MIN_BLOCK_X_WITH_STATEMENT + this.edgeShapeWidth_
        );
        cursorX = Math.max(cursorX, inputRows.rightEdge);
      }
      this.width = Math.max(this.width, cursorX);
      if (!this.edgeShape_ || hasStatementInputs) {
        // Include corner radius in drawing the horizontal line.
        steps.push("H", cursorX - Blockly.BlockSvg.CORNER_RADIUS);
        steps.push(Blockly.BlockSvg.TOP_RIGHT_CORNER);
      } else {
        // Don't include corner radius - no corner (edge shape drawn).
        steps.push("H", cursorX - this.edgeShapeWidth_);
      }
      // Subtract CORNER_RADIUS * 2 to account for the top right corner
      // and also the bottom right corner. Only move vertically the non-corner length.
      if (!this.edgeShape_ || hasStatementInputs) {
        if (y == inputRows.length - 1) {
          // Consecutive rows share their corners, which leaves the right edge
          // short by CORNER_RADIUS per extra row.
          steps.push(
            "V",
            cursorY + row.height - Blockly.BlockSvg.CORNER_RADIUS
          );
        } else {
          steps.push("v", row.height - Blockly.BlockSvg.CORNER_RADIUS * 2);
        }
      }
      prevRowWidth = cursorX;
    } else if (row.type == Blockly.NEXT_STATEMENT) {
      // Nested statement.
      input = row[0];
      fieldX = cursorX;
      // Align fields vertically within the row.
      // In renderFields_, the field is further centered by its own height.
      fieldY = cursorY;
      fieldY += Blockly.BlockSvg.MIN_STATEMENT_INPUT_HEIGHT;
      this.renderFields_(input.fieldRow, fieldX, fieldY);
      // Move to the start of the notch.
      cursorX = inputRows.statementEdge + Blockly.BlockSvg.NOTCH_WIDTH;

      if (this.type == Blockly.PROCEDURES_DEFINITION_BLOCK_TYPE) {
        this.renderDefineBlock_(steps, inputRows, input, row, cursorY);
      } else {
        Blockly.BlockSvg.drawStatementInputFromTopRight_(
          steps,
          cursorX,
          inputRows.rightEdge,
          row,
          this
        );
      }

      // Create statement connection.
      connectionX = this.RTL ? -cursorX : cursorX;
      input.connection.setOffsetInBlock(connectionX, cursorY);
      if (input.connection.isConnected()) {
        this.width = Math.max(
          this.width,
          inputRows.statementEdge +
            input.connection.targetBlock().getHeightWidth().width +
            (hasStatementInputs ? this.edgeShapeWidth_ : 0)
        );
      }
      if (
        this.type != Blockly.PROCEDURES_DEFINITION_BLOCK_TYPE &&
        (y == inputRows.length - 1 ||
          inputRows[y + 1].type == Blockly.NEXT_STATEMENT)
      ) {
        // If the final input is a statement stack, add a small row underneath.
        // Consecutive statement stacks are also separated by a small divider.
        steps.push(Blockly.BlockSvg.TOP_RIGHT_CORNER);
        steps.push(
          "v",
          Blockly.BlockSvg.EXTRA_STATEMENT_ROW_Y -
            2 * Blockly.BlockSvg.CORNER_RADIUS
        );
        cursorY += Blockly.BlockSvg.EXTRA_STATEMENT_ROW_Y;
      }
      prevRowWidth = cursorX;
    } else if (row[0].isNewRow) {
      // Inline inputs. But on a new row.
      input = row[0];
      // Align fields vertically within the row.
      // In renderFields_, the field is further centered by its own height.
      if (!this.shouldRenderOutputShape()) {
        cursorY -= Blockly.BlockSvg.CORNER_RADIUS;
      }

      for (let x = 0; (input = row[x]); x++) {
        // Align fields vertically within the row.
        // Moves the field to half of the row's height.
        // In renderFields_, the field is further centered
        // by its own rendered height.
        fieldY = cursorY + row.height / 2;
        fieldX = Blockly.BlockSvg.getAlignedCursor_(
          cursorX,
          input,
          inputRows.rightEdge
        );

        cursorX = this.renderFields_(input.fieldRow, fieldX, fieldY);
        if (input.type == Blockly.INPUT_VALUE) {
          cursorX = this.renderValueInput_(
            input,
            fieldX,
            cursorX,
            cursorY,
            row.height
          );
        }
      }
      // Remove final separator and replace it with right-padding.
      cursorX -= Blockly.BlockSvg.SEP_SPACE_X;
      cursorX += row.paddingEnd;
      // Update right edge for all inputs, such that all rows
      // stretch to be at least the size of all previous rows.
      inputRows.rightEdge = Math.max(cursorX, inputRows.rightEdge);
      // Move to the right edge
      cursorX = Math.max(cursorX, inputRows.rightEdge);
      this.width = Math.max(this.width, cursorX);
      if (!this.edgeShape_ || hasStatementInputs) {
        if (cursorX > prevRowWidth) {
          // Include corner radius in drawing the horizontal line.
          steps.push(
            "H",
            cursorX - Blockly.BlockSvg.CORNER_RADIUS - this.edgeShapeWidth_
          );
          steps.push(Blockly.BlockSvg.TOP_RIGHT_CORNER);
        } else {
          // Don't include corner radius - no corner (edge shape drawn).
          steps.push("H", cursorX - this.edgeShapeWidth_);
          steps.push("v", Blockly.BlockSvg.CORNER_RADIUS);
        }
      } else {
        // Don't include corner radius - no corner (edge shape drawn).
        steps.push("H", cursorX - this.edgeShapeWidth_);
      }
      // Subtract CORNER_RADIUS * 2 to account for the top right corner
      // and also the bottom right corner. Only move vertically the non-corner length.
      if (!this.edgeShape_ || hasStatementInputs) {
        if (y == inputRows.length - 1) {
          // Consecutive rows share their corners, which leaves the right edge
          // short by CORNER_RADIUS per extra row. Stretch the last row to the
          // block's full height so the bottom edge lines up with cursorY.
          steps.push(
            "V",
            cursorY + row.height - Blockly.BlockSvg.CORNER_RADIUS
          );
        } else {
          steps.push("v", row.height - Blockly.BlockSvg.CORNER_RADIUS * 2);
        }
      }
      prevRowWidth = cursorX;
    }
    cursorY += row.height;
  }
  this.drawEdgeShapeRight_(steps, cursorY);
  if (!inputRows.length) {
    cursorY = Blockly.BlockSvg.MIN_BLOCK_Y;
    steps.push("V", cursorY);
  }
  return cursorY;
};

/**
 * Position and render a value input connection.
 * @param {!Blockly.Input} input Input to render.
 * @param {number} fieldX Start of the input's fields.
 * @param {number} cursorX Cursor position after rendering the fields.
 * @param {number} cursorY Top of the input row.
 * @param {number} rowHeight Height of the input row.
 * @return {number} Updated horizontal cursor position.
 * @private
 */
Blockly.BlockSvg.prototype.renderValueInput_ = function (
  input,
  fieldX,
  cursorX,
  cursorY,
  rowHeight
) {
  const inputX = input.extendableArrayField ? fieldX : cursorX;
  const connectionX = this.RTL ? -inputX : inputX;
  const connectionY = cursorY + rowHeight / 2;
  input.connection.setOffsetInBlock(connectionX, connectionY);
  this.renderInputShape_(input, inputX, connectionY);
  if (!input.extendableArrayField || input.connection.targetConnection) {
    return cursorX + input.renderWidth + Blockly.BlockSvg.SEP_SPACE_X;
  }
  return cursorX;
};

/**
 * Negate every numeric token in a set of relative SVG path step strings.
 * @param {!Array.<string>} steps Path step strings to mirror.
 * @return {!Array.<string>} A new array of mirrored path step strings.
 * @private
 */
Blockly.BlockSvg.mirrorEdgeSteps_ = function (steps) {
  return steps.map(function (step) {
    return String(step).replace(/-?\d+(?:\.\d+)?/g, function (token) {
      const negated = -parseFloat(token);
      return String(negated === 0 ? 0 : negated);
    });
  });
};

/**
 * Render the input shapes.
 * If there's a connected block, hide the input shape.
 * Otherwise, draw and set the position of the input shape.
 * @param {!Blockly.Input} input Input to be rendered.
 * @param {Number} x X offset of input.
 * @param {Number} y Y offset of input.
 */
Blockly.BlockSvg.prototype.renderInputShape_ = function (input, x, y) {
  const inputShape = input.outlinePath;
  if (!inputShape) {
    // No input shape for this input - e.g., the block is an insertion marker.
    return;
  }
  if (input.extendableArrayField) {
    const padding = 2;
    const fieldSize = input.extendableArrayField.getSize();
    const width = fieldSize.width + padding * 2;
    const height = fieldSize.height + padding * 2;
    const inputShapeX = this.RTL ? -x - width + padding : x - padding;
    const inputShapeY = y - height / 2;
    const scaleX = width / Blockly.BlockSvg.INPUT_SHAPE_SQUARE_WIDTH;
    const scaleY = height / Blockly.BlockSvg.INPUT_SHAPE_HEIGHT;
    inputShape.setAttribute("d", Blockly.BlockSvg.INPUT_SHAPE_SQUARE);
    inputShape.setAttribute(
      "transform",
      "translate(" +
        inputShapeX +
        "," +
        inputShapeY +
        ") scale(" +
        scaleX +
        "," +
        scaleY +
        ")"
    );
    inputShape.setAttribute("data-argument-type", "square");
    const fieldRoot = input.extendableArrayField.getSvgRoot();
    if (
      fieldRoot &&
      fieldRoot.parentNode &&
      inputShape.parentNode == fieldRoot.parentNode
    ) {
      fieldRoot.parentNode.insertBefore(inputShape, fieldRoot);
    }
    inputShape.setAttribute("style", "visibility: hidden");
    return;
  }
  // Input shapes are only visibly rendered on non-connected slots.
  if (input.connection.targetConnection) {
    inputShape.setAttribute("style", "visibility: hidden");
    if (input.booleanCheckbox) {
      input.booleanCheckbox.setAttribute("style", "visibility: hidden");
    }
  } else {
    let inputShapeX = 0,
      inputShapeY = 0;
    const inputShapeInfo = Blockly.BlockSvg.getInputShapeInfo_(
      input.connection.getOutputShape()
    );
    if (this.RTL) {
      inputShapeX = -x - inputShapeInfo.width;
    } else {
      inputShapeX = x;
    }
    inputShapeY =
      y - (inputShapeInfo.height || Blockly.BlockSvg.INPUT_SHAPE_HEIGHT) / 2;
    inputShape.setAttribute("d", inputShapeInfo.path);
    inputShape.setAttribute(
      "transform",
      "translate(" + inputShapeX + "," + inputShapeY + ")"
    );
    inputShape.setAttribute("data-argument-type", inputShapeInfo.argType);
    inputShape.setAttribute("style", "visibility: visible");
    if (inputShapeInfo.argType == "boolean") {
      // Allow a custom cursor for the field to use as a "quick callback".
      if (!input.booleanCheckbox) {
        input.booleanCheckbox = Blockly.utils.createSvgElement("path", {
          class: "blocklyText blocklyBooleanCheckbox",
          opacity: "0.5",
          d: Blockly.FieldCheckbox.CROSS,
        });
        inputShape.after(input.booleanCheckbox);
      }
      input.booleanCheckbox.setAttribute(
        "transform",
        "translate(" +
          (inputShapeX + 24) +
          "," +
          (inputShapeY + 16) +
          ") scale(1.5)"
      );
      input.booleanCheckbox.setAttribute("style", "visibility: visible");
      inputShape.style.cursor = Blockly.FieldCheckbox.prototype.CURSOR;
    }
  }
};

/**
 * Render the bottom edge of the block.
 * @param {!Array.<string>} steps Path of block outline.
 * @param {number} cursorY Height of block.
 * @private
 */
Blockly.BlockSvg.prototype.renderDrawBottom_ = function (steps, cursorY) {
  this.height = cursorY;
  if (
    !this.edgeShape_ ||
    this.inputList.find((v) => v.type == Blockly.NEXT_STATEMENT)
  ) {
    steps.push(Blockly.BlockSvg.BOTTOM_RIGHT_CORNER);
  }
  if (this.nextConnection && this.shouldRenderStatementShape()) {
    const notchOffset = this.isDualBlock() ? this.edgeShapeWidth_ : 0;
    // Move to the right-side of the notch.
    const notchStart =
      notchOffset +
      Blockly.BlockSvg.NOTCH_WIDTH +
      Blockly.BlockSvg.NOTCH_START_PADDING +
      Blockly.BlockSvg.CORNER_RADIUS;
    steps.push("H", notchStart, " ");
    steps.push(Blockly.BlockSvg.NOTCH_PATH_RIGHT);
    // Create next block connection.
    const connectionX = this.RTL
      ? -(notchOffset + Blockly.BlockSvg.NOTCH_WIDTH)
      : notchOffset + Blockly.BlockSvg.NOTCH_WIDTH;
    this.nextConnection.setOffsetInBlock(connectionX, cursorY);
    // Include height of notch in block height.
    this.height += Blockly.BlockSvg.NOTCH_HEIGHT;
  }
  // Bottom horizontal line
  if (!this.edgeShape_) {
    steps.push("H", Blockly.BlockSvg.CORNER_RADIUS);
    // Bottom left corner
    steps.push(Blockly.BlockSvg.BOTTOM_LEFT_CORNER);
  } else {
    steps.push("H", this.edgeShapeWidth_);
  }
};

/**
 * Render the left edge of the block.
 * @param {!Array.<string>} steps Path of block outline.
 * @param {number} cursorY Height of block.
 * @private
 */
Blockly.BlockSvg.prototype.renderDrawLeft_ = function (steps) {
  const hasRenderedNextConnection =
    this.nextConnection && this.shouldRenderStatementShape();
  const bodyHeight =
    this.height -
    (hasRenderedNextConnection ? Blockly.BlockSvg.NOTCH_HEIGHT : 0);
  if (this.shouldRenderOutputShape()) {
    // Scratch-style reporters have output connection y at half block height.
    this.outputConnection.setOffsetInBlock(0, bodyHeight / 2);
  }
  if (this.edgeShape_) {
    const edgeHeight = this.edgeShapeWidth_ * 2;
    const straightHeight = bodyHeight - edgeHeight;
    const halfStraight = Math.max(0, straightHeight / 2);

    // Draw the left-side edge shape.
    const w = this.edgeShapeWidth_;
    if (this.edgeShapeDef_) {
      // Custom shape definitions own their edge path. Only `leftEdge` is
      // required; `rightEdge` is mirrored from it automatically when the
      // definition doesn't provide its own (see drawCustomShapeEdge_).
      Blockly.BlockSvg.drawCustomShapeEdge_(
        this.edgeShapeDef_,
        "leftEdge",
        steps,
        w,
        halfStraight
      );
    } else if (this.edgeShape_ === Blockly.OUTPUT_SHAPE_ROUND) {
      // Draw a rounded arc.
      const k = 0.5523;
      // Top half
      steps.push(`
        c -${w * k} 0
        -${w} -${w * (1 - k)}
        -${w} -${w}
      `);
      if (halfStraight > 0) {
        steps.push("v", halfStraight * -2);
      }
      // Bottom half
      steps.push(`
        c 0 -${w * k},
        ${w * (1 - k)} -${w},
        ${w} -${w}
      `);
    } else if (this.edgeShape_ === Blockly.OUTPUT_SHAPE_HEXAGONAL) {
      // Draw a half-hexagon.
      steps.push(`l ${-w} ${-w}`);
      steps.push(`l ${w} ${-w}`);
    } else if (this.edgeShape_ === Blockly.OUTPUT_SHAPE_OBJECT) {
      steps.push(
        " c " +
          -0.5625 * w +
          " " +
          -0.125 * w +
          " " +
          -0.25 * w +
          " " +
          -w +
          " " +
          -w +
          " " +
          -w
      );
      steps.push(
        " c " +
          0.75 * w +
          " 0 " +
          0.4375 * w +
          " " +
          -0.875 * w +
          " " +
          w +
          " " +
          -w
      );
    }
  }
  steps.push("z");
};

/**
 * Draw the edge shape (rounded or hexagonal) on the right side of a block with
 * an output.
 * @param {!Array.<string>} steps Path of block outline.
 * @param {number} cursorY The total height of the block.
 * @private
 */
Blockly.BlockSvg.prototype.drawEdgeShapeRight_ = function (steps, cursorY) {
  if (
    this.edgeShape_ &&
    !this.inputList.some((input) => input.type === Blockly.NEXT_STATEMENT)
  ) {
    const edgeHeight = this.edgeShapeWidth_ * 2;
    const straightHeight = cursorY - edgeHeight;
    const halfStraight = Math.max(0, straightHeight / 2);

    // Draw the right-side edge shape.
    const w = this.edgeShapeWidth_;
    if (this.edgeShapeDef_) {
      // Custom shape definitions own their edge path.
      Blockly.BlockSvg.drawCustomShapeEdge_(
        this.edgeShapeDef_,
        "rightEdge",
        steps,
        w,
        halfStraight
      );
    } else if (this.edgeShape_ === Blockly.OUTPUT_SHAPE_ROUND) {
      // Draw a rounded arc.
      const k = 0.5523;
      // Top half
      steps.push(`
        c ${w * k} 0
        ${w} ${w * (1 - k)}
        ${w} ${w}
      `);
      if (halfStraight > 0) {
        steps.push("v", halfStraight * 2);
      }
      // Bottom half
      steps.push(`
        c 0 ${w * k},
        -${w * (1 - k)} ${w},
        -${w} ${w}
      `);
    } else if (this.edgeShape_ === Blockly.OUTPUT_SHAPE_HEXAGONAL) {
      // Draw a half-hexagon.
      steps.push(`l ${w} ${w}`);
      steps.push(`l ${-w} ${w}`);
    } else if (this.edgeShape_ === Blockly.OUTPUT_SHAPE_OBJECT) {
      steps.push(
        " c " +
          0.5625 * w +
          " " +
          0.125 * w +
          " " +
          0.25 * w +
          " " +
          w +
          " " +
          w +
          " " +
          w
      );
      steps.push(
        " c " +
          -0.75 * w +
          " 0 " +
          -0.4375 * w +
          " " +
          0.875 * w +
          " " +
          -w +
          " " +
          w
      );
    }
  }
};

/**
 * Position an new block correctly, so that it doesn't move the existing block
 * when connected to it.
 * @param {!Blockly.Block} newBlock The block to position - either the first
 *     block in a dragged stack or an insertion marker.
 * @param {!Blockly.Connection} newConnection The connection on the new block's
 *     stack - either a connection on newBlock, or the last NEXT_STATEMENT
 *     connection on the stack if the stack's being dropped before another
 *     block.
 * @param {!Blockly.Connection} existingConnection The connection on the
 *     existing block, which newBlock should line up with.
 */
Blockly.BlockSvg.prototype.positionNewBlock = function (
  newBlock,
  newConnection,
  existingConnection
) {
  // We only need to position the new block if it's before the existing one,
  // otherwise its position is set by the previous block.
  if (newConnection.type == Blockly.NEXT_STATEMENT) {
    const dx = existingConnection.x_ - newConnection.x_;
    const dy = existingConnection.y_ - newConnection.y_;

    newBlock.moveBy(dx, dy);
  }
};

/**
 * Draw the outline of a statement input, starting at the top right corner.
 * @param {!Array.<string>} steps Path of block outline.
 * @param {number} cursorX The x position of the start of the notch at the top
 *     of the input.
 * @param {number} rightEdge The far right edge of the block, which determines
 *     how wide the statement input is.
 * @param {!Array.<!Object>} row An object containing information about the
 *     current row, including its height and whether it should have a notch at
 *     the bottom.
 * @private
 */
Blockly.BlockSvg.drawStatementInputFromTopRight_ = function (
  steps,
  cursorX,
  rightEdge,
  row,
  block
) {
  Blockly.BlockSvg.drawStatementInputTop_(steps, cursorX, block);
  steps.push("v", row.height - 2 * Blockly.BlockSvg.CORNER_RADIUS);
  Blockly.BlockSvg.drawStatementInputBottom_(steps, rightEdge, row);
};

/**
 * Draw the top of the outline of a statement input, starting at the top right
 * corner.
 * @param {!Array.<string>} steps Path of block outline.
 * @param {number} cursorX The x position of the start of the notch at the top
 *     of the input.
 * @private
 */
Blockly.BlockSvg.drawStatementInputTop_ = function (steps, cursorX, block) {
  steps.push(Blockly.BlockSvg.BOTTOM_RIGHT_CORNER);
  steps.push(
    "H",
    cursorX +
      Blockly.BlockSvg.STATEMENT_INPUT_INNER_SPACE +
      2 * Blockly.BlockSvg.CORNER_RADIUS +
      block.edgeShapeWidth_
  );
  steps.push(Blockly.BlockSvg.NOTCH_PATH_RIGHT);
  steps.push("h", "-" + Blockly.BlockSvg.STATEMENT_INPUT_INNER_SPACE);
  steps.push(Blockly.BlockSvg.INNER_TOP_LEFT_CORNER);
};

/**
 * Draw the bottom of the outline of a statement input, starting at the inner
 * left corner.
 * @param {!Array.<string>} steps Path of block outline.
 * @param {number} rightEdge The far right edge of the block, which determines
 *     how wide the statement input is.
 * @param {!Array.<!Object>} row An object containing information about the
 *     current row, including its height and whether it should have a notch at
 *     the bottom.
 * @private
 */
Blockly.BlockSvg.drawStatementInputBottom_ = function (steps, rightEdge, row) {
  steps.push(Blockly.BlockSvg.INNER_BOTTOM_LEFT_CORNER);
  if (row.statementNotchAtBottom) {
    steps.push("h ", Blockly.BlockSvg.STATEMENT_INPUT_INNER_SPACE);
    steps.push(Blockly.BlockSvg.NOTCH_PATH_LEFT);
  }
  steps.push("H", rightEdge - Blockly.BlockSvg.CORNER_RADIUS);
};

/**
 * Render part of the hat and the right side of the define block to fully wrap
 * the connected statement block.
 * Scratch-specific.
 * @param {!Array.<string>} steps Path of block outline.
 * @param {!Array.<!Array.<!Object>>} inputRows 2D array of objects, each
 *     containing position information.
 * @param {!Blockly.Input} input The input that is currently being rendered.
 * @param {!Array.<!Object>} row An object containing information about the
 *     current row, including its height and whether it should have a notch at
 *     the bottom.
 * @param {number} cursorY The y position of the start of this row.  Used to
 *     position the following dummy input's fields.
 * @private
 */
Blockly.BlockSvg.prototype.renderDefineBlock_ = function (
  steps,
  inputRows,
  input,
  row,
  cursorY
) {
  // Following text shows up as a dummy input after the statement input, which
  // we are forcing to stay inline with the statement input instead of letting
  // it drop to a new line.
  const hasFollowingText = row.length == 2;

  // Figure out where the right side of the block is.
  let rightSide = inputRows.rightEdge;
  if (input.connection && input.connection.targetBlock()) {
    rightSide =
      inputRows.statementEdge +
      input.connection.targetBlock().getHeightWidth().width +
      Blockly.BlockSvg.DEFINE_BLOCK_PADDING_RIGHT;
  } else {
    // Handles the case where block is being rendered as an insertion marker
    rightSide =
      Math.max(Blockly.BlockSvg.MIN_BLOCK_X_WITH_STATEMENT, rightSide) +
      Blockly.BlockSvg.DEFINE_BLOCK_PADDING_RIGHT;
  }
  rightSide -= Blockly.BlockSvg.DEFINE_HAT_CORNER_RADIUS;

  if (hasFollowingText) {
    const followingTextInput = row[1];
    const fieldStart = rightSide + 3 * Blockly.BlockSvg.SEP_SPACE_X;
    rightSide += followingTextInput.fieldRow[0].getSize().width;
    rightSide += 2 * Blockly.BlockSvg.SEP_SPACE_X;

    // Align fields vertically within the row.
    // In renderFields_, the field is further centered by its own height.
    // The dummy input's fields did not get laid out normally because we're
    // forcing them to stay inline with a statement input.
    let fieldY = cursorY;
    fieldY += Blockly.BlockSvg.MIN_STATEMENT_INPUT_HEIGHT;
    this.renderFields_(followingTextInput.fieldRow, fieldStart, fieldY);
  }
  // Draw the top and the right corner of the hat.
  steps.push("H", rightSide);
  steps.push(Blockly.BlockSvg.TOP_RIGHT_CORNER_DEFINE_HAT);
  row.height += 3 * Blockly.BlockSvg.GRID_UNIT;
  // Draw the right side of the block around the statement input.
  steps.push("v", row.height);
  // row.height will be used to update the cursor in the calling function.
  row.height += Blockly.BlockSvg.GRID_UNIT;
};

/**
 * Draw the given side of a custom shape's edge.
 * @param {!Object} shapeDef The custom shape definition.
 * @param {string} side 'leftEdge' or 'rightEdge'.
 * @param {!Array.<string>} steps Path of block outline to push onto.
 * @param {number} w Horizontal size of the edge shape.
 * @param {number} halfStraight Half of the straight run between the two
 *     segments of the edge.
 * @private
 */
Blockly.BlockSvg.drawCustomShapeEdge_ = function (
  shapeDef,
  side,
  steps,
  w,
  halfStraight
) {
  if (typeof shapeDef[side] === "function") {
    shapeDef[side](steps, w, halfStraight);
    return;
  }
  const otherSide = side === "leftEdge" ? "rightEdge" : "leftEdge";
  const otherSteps = [];
  shapeDef[otherSide](otherSteps, w, halfStraight);
  steps.push.apply(steps, Blockly.BlockSvg.mirrorEdgeSteps_(otherSteps));
};

/**
 * Build the closed input-hole geometry for a custom shape definition from its
 * leftEdge and optional rightEdge functions.
 * @param {!Object} shapeDef The custom shape definition.
 * @return {?Object} An object with `path`, `argType`, `width` and `height`, or
 *     null when the definition can't be auto-generated.
 * @private
 */
Blockly.BlockSvg.getCustomInputShapeInfo_ = function (shapeDef) {
  if (!shapeDef || typeof shapeDef.leftEdge !== "function") {
    return null;
  }

  const height = Blockly.BlockSvg.INPUT_SHAPE_HEIGHT;
  let w =
    typeof shapeDef.edgeWidth === "function"
      ? shapeDef.edgeWidth(height)
      : height / 2;
  if (typeof w !== "number" || !isFinite(w)) {
    w = height / 2;
  }
  w = Math.max(0, Math.min(w, height / 2));
  const halfStraight = Math.max(0, (height - 2 * w) / 2);

  const width = Blockly.BlockSvg.INPUT_SHAPE_CUSTOM_WIDTH;
  const straight = Math.max(0, width - 2 * w);

  const steps = [];
  steps.push("M " + w + ",0");
  steps.push("H", straight + w);
  Blockly.BlockSvg.drawCustomShapeEdge_(
    shapeDef,
    "rightEdge",
    steps,
    w,
    halfStraight
  );
  steps.push("H", w);
  Blockly.BlockSvg.drawCustomShapeEdge_(
    shapeDef,
    "leftEdge",
    steps,
    w,
    halfStraight
  );
  steps.push("z");

  return {
    path: steps.join(" "),
    argType: (shapeDef && shapeDef.argType) || "round",
    width: width,
    height: height,
  };
};

/**
 * Get some information about the input shape to draw, based on the type of the
 * connection.
 * @param {number} shape An enum representing the shape of the connection we're
 *     drawing around.
 * @return {!Object} An object containing an SVG path, a string representation
 *     of the argument type, and a width.
 * @private
 */
Blockly.BlockSvg.getInputShapeInfo_ = function (shape) {
  // Custom shapes define their own hole geometry.
  const shapeDef = Blockly.BlockShapes.resolve(shape);
  if (shapeDef && typeof shapeDef.inputShape === "function") {
    const custom = shapeDef.inputShape();
    if (custom && custom.path) {
      return {
        path: custom.path,
        argType: custom.argType || "round",
        width: custom.width || 0,
        height: custom.height || Blockly.BlockSvg.INPUT_SHAPE_HEIGHT,
      };
    }
  }
  if (shapeDef) {
    const autoShape = Blockly.BlockSvg.getCustomInputShapeInfo_(shapeDef);
    if (autoShape) return autoShape;
  }

  let inputShapePath = null;
  let inputShapeArgType = null;
  let inputShapeWidth = 0;

  switch (shape) {
    case Blockly.OUTPUT_SHAPE_HEXAGONAL:
      inputShapePath = Blockly.BlockSvg.INPUT_SHAPE_HEXAGONAL;
      inputShapeWidth = Blockly.BlockSvg.INPUT_SHAPE_HEXAGONAL_WIDTH;
      inputShapeArgType = "boolean";
      break;
    case Blockly.OUTPUT_SHAPE_ROUND:
      inputShapePath = Blockly.BlockSvg.INPUT_SHAPE_ROUND;
      inputShapeWidth = Blockly.BlockSvg.INPUT_SHAPE_ROUND_WIDTH;
      inputShapeArgType = "round";
      break;
    case Blockly.OUTPUT_SHAPE_OBJECT:
      inputShapePath = Blockly.BlockSvg.INPUT_SHAPE_OBJECT;
      inputShapeWidth = Blockly.BlockSvg.INPUT_SHAPE_OBJECT_WIDTH;
      inputShapeArgType = "object";
      break;
    case Blockly.OUTPUT_SHAPE_SQUARE:
    default: // If the input connection is not connected, draw a hole shape.
      inputShapePath = Blockly.BlockSvg.INPUT_SHAPE_SQUARE;
      inputShapeWidth = Blockly.BlockSvg.INPUT_SHAPE_SQUARE_WIDTH;
      inputShapeArgType = "square";
      break;
  }
  return {
    path: inputShapePath,
    argType: inputShapeArgType,
    width: inputShapeWidth,
    height: Blockly.BlockSvg.INPUT_SHAPE_HEIGHT,
  };
};

/**
 * Get the correct cursor position for the given input, based on alignment,
 * the total size of the block, and the size of the input.
 * @param {number} cursorX The minimum x value of the cursor.
 * @param {!Blockly.Input} input The input to align the fields for.
 * @param {number} rightEdge The maximum width of the block.  Right-aligned
 *     fields are positioned based on this number.
 * @return {number} The new cursor position.
 * @private
 */
Blockly.BlockSvg.getAlignedCursor_ = function (cursorX, input, rightEdge) {
  // Align inline field rows (left/right/centre).
  if (input.align === Blockly.ALIGN_RIGHT) {
    cursorX += rightEdge - input.fieldWidth - 2 * Blockly.BlockSvg.SEP_SPACE_X;
  } else if (input.align === Blockly.ALIGN_CENTRE) {
    cursorX = Math.max(cursorX, rightEdge / 2 - input.fieldWidth / 2);
  }
  return cursorX;
};

/**
 * Update all of the connections on this block with the new locaitons calculated
 * in renderCompute, and move all of the connected blocks based on the new
 * connection locations.
 * @private
 */
Blockly.BlockSvg.prototype.renderMoveConnections_ = function () {
  const blockTL = this.getRelativeToSurfaceXY();
  const branchedReporterTL = blockTL.clone().translate(this.edgeShapeWidth_, 0);
  // Don't tighten previous or output connections because they are inferior.
  if (this.previousConnection) {
    this.previousConnection.moveToOffset(blockTL);
  }
  if (this.outputConnection) {
    this.outputConnection.moveToOffset(blockTL);
  }

  for (let i = 0; i < this.inputList.length; i++) {
    const inp = this.inputList[i];
    const conn = inp.connection;
    if (conn) {
      conn.moveToOffset(
        this.inputList[i].type == Blockly.NEXT_STATEMENT
          ? branchedReporterTL
          : blockTL
      );
      if (conn.isConnected()) {
        conn.tighten_();
      }
    }
  }

  if (this.nextConnection) {
    this.nextConnection.moveToOffset(blockTL);
    if (this.nextConnection.isConnected()) {
      this.nextConnection.tighten_();
    }
  }
};
