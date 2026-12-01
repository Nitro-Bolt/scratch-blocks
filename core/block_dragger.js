/**
 * @license
 * Visual Blocks Editor
 *
 * Copyright 2017 Google Inc.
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
 * @fileoverview Methods for dragging a block visually.
 * @author fenichel@google.com (Rachel Fenichel)
 */

import goog from "../closure-library/closure/goog/base.js";
import Blockly from "./blockly_namespace.js";
import "./block_animations.js";
import "./block_events.js";
import "./scratch_events.js";
import "./insertion_marker_manager.js";
import "../closure-library/closure/goog/math/coordinate.js";
import "../closure-library/closure/goog/asserts/asserts.js";

/**
 * Class for a block dragger.  It moves blocks around the workspace when they
 * are being dragged by a mouse or touch.
 * @param {!Blockly.BlockSvg} block The block to drag.
 * @param {!Blockly.WorkspaceSvg} workspace The workspace to drag on.
 * @constructor
 */
Blockly.BlockDragger = function (block, workspace) {
  /**
   * The top block in the stack that is being dragged.
   * @type {!Blockly.BlockSvg}
   * @private
   */
  this.draggingBlock_ = block;

  /**
   * The workspace on which the block is being dragged.
   * @type {!Blockly.WorkspaceSvg}
   * @private
   */
  this.workspace_ = workspace;

  /**
   * Object that keeps track of connections on dragged blocks.
   * @type {!Blockly.InsertionMarkerManager}
   * @private
   */
  this.draggedConnectionManager_ = new Blockly.InsertionMarkerManager(
    this.draggingBlock_
  );

  /**
   * Which delete area the mouse pointer is over, if any.
   * One of {@link Blockly.DELETE_AREA_TRASH},
   * {@link Blockly.DELETE_AREA_TOOLBOX}, or {@link Blockly.DELETE_AREA_NONE}.
   * @type {?number}
   * @private
   */
  this.deleteArea_ = null;

  /**
   * Whether the block would be deleted if dropped immediately.
   * @type {boolean}
   * @private
   */
  this.wouldDeleteBlock_ = false;

  /**
   * Whether the currently dragged block is outside of the workspace. Keep
   * track so that we can fire events only when this changes.
   * @type {boolean}
   * @private
   */
  this.wasOutside_ = false;

  /**
   * The location of the top left corner of the dragging block at the beginning
   * of the drag in workspace coordinates.
   * @type {!goog.math.Coordinate}
   * @private
   */
  this.startXY_ = this.draggingBlock_.getRelativeToSurfaceXY();

  /**
   * Other selected stacks which move with the primary dragged stack.
   * @type {!Array.<!Blockly.BlockSvg>}
   * @private
   */
  this.additionalDraggingBlocks_ = workspace.getSelectedBlocks
    ? workspace.getSelectedBlocks().filter(function (selectedBlock) {
        return selectedBlock !== block && selectedBlock.isMovable();
      })
    : [];

  /** @type {!Array.<!goog.math.Coordinate>} @private */
  this.additionalStartXY_ = this.additionalDraggingBlocks_.map(
    function (selectedBlock) {
      return selectedBlock.getRelativeToSurfaceXY();
    }
  );

  /**
   * Wrapper holding all selected scripts on the drag surface.
   * @type {SVGElement}
   * @private
   */
  this.multiDragSurfaceGroup_ = null;

  /**
   * A list of all of the icons (comment, warning, and mutator) that are
   * on this block and its descendants.  Moving an icon moves the bubble that
   * extends from it if that bubble is open.
   * @type {Array.<!Object>}
   * @private
   */
  this.dragIconData_ = Blockly.BlockDragger.initIconData_(block);
  for (let i = 0; i < this.additionalDraggingBlocks_.length; i++) {
    this.dragIconData_.push.apply(
      this.dragIconData_,
      Blockly.BlockDragger.initIconData_(this.additionalDraggingBlocks_[i])
    );
  }
};

/**
 * Sever all links from this object.
 * @package
 */
Blockly.BlockDragger.prototype.dispose = function () {
  this.draggingBlock_ = null;
  this.workspace_ = null;
  this.startWorkspace_ = null;
  this.dragIconData_.length = 0;
  this.additionalDraggingBlocks_.length = 0;
  this.additionalStartXY_.length = 0;
  this.multiDragSurfaceGroup_ = null;

  if (this.draggedConnectionManager_) {
    this.draggedConnectionManager_.dispose();
    this.draggedConnectionManager_ = null;
  }
};

/**
 * Make a list of all of the icons (comment, warning, and mutator) that are
 * on this block and its descendants.  Moving an icon moves the bubble that
 * extends from it if that bubble is open.
 * @param {!Blockly.BlockSvg} block The root block that is being dragged.
 * @return {!Array.<!Object>} The list of all icons and their locations.
 * @private
 */
Blockly.BlockDragger.initIconData_ = function (block) {
  let descendant;
  // Build a list of icons that need to be moved and where they started.
  const dragIconData = [];
  const descendants = block.getDescendants(false);
  for (let i = 0; (descendant = descendants[i]); i++) {
    const icons = descendant.getIcons();
    for (let j = 0; j < icons.length; j++) {
      const data = {
        // goog.math.Coordinate with x and y properties (workspace coordinates).
        location: icons[j].getIconLocation(),
        // Blockly.Icon
        icon: icons[j],
      };
      dragIconData.push(data);
    }
  }
  return dragIconData;
};

/**
 * Start dragging a block.  This includes moving it to the drag surface.
 * @param {!goog.math.Coordinate} currentDragDeltaXY How far the pointer has
 *     moved from the position at mouse down, in pixel units.
 * @package
 */
Blockly.BlockDragger.prototype.startBlockDrag = function (currentDragDeltaXY) {
  if (!Blockly.Events.getGroup()) {
    Blockly.Events.setGroup(true);
  }

  this.workspace_.setResizesEnabled(false);
  Blockly.BlockAnimations.disconnectUiStop();

  if (this.draggingBlock_.getParent()) {
    this.draggingBlock_.unplug();
    const delta = this.pixelsToWorkspaceUnits_(currentDragDeltaXY);
    const newLoc = goog.math.Coordinate.sum(this.startXY_, delta);

    this.draggingBlock_.translate(newLoc.x, newLoc.y);
    Blockly.BlockAnimations.disconnectUiEffect(this.draggingBlock_);
  }
  this.draggingBlock_.setDragging(true);
  for (let i = 0; i < this.additionalDraggingBlocks_.length; i++) {
    this.additionalDraggingBlocks_[i].setDragging(true);
  }
  // For future consideration: we may be able to put moveToDragSurface inside
  // the block dragger, which would also let the block not track the block drag
  // surface.
  if (
    this.additionalDraggingBlocks_.length &&
    this.draggingBlock_.useDragSurface_
  ) {
    this.moveSelectionToDragSurface_();
  } else {
    this.draggingBlock_.moveToDragSurface_();
    const canvas = this.workspace_.getCanvas();
    if (
      this.additionalDraggingBlocks_.length &&
      !this.draggingBlock_.useDragSurface_
    ) {
      canvas.appendChild(this.draggingBlock_.getSvgRoot());
    }
    for (let i = 0; i < this.additionalDraggingBlocks_.length; i++) {
      canvas.appendChild(this.additionalDraggingBlocks_[i].getSvgRoot());
    }
  }

  const toolbox = this.workspace_.getToolbox();
  if (toolbox) {
    const style = this.draggingBlock_.isDeletable()
      ? "blocklyToolboxDelete"
      : "blocklyToolboxGrab";
    toolbox.addStyle(style);
  }
};

/** Move every selected script onto one shared drag-surface layer. @private */
Blockly.BlockDragger.prototype.moveSelectionToDragSurface_ = function () {
  const surface = this.workspace_.blockDragSurface_;
  const group = Blockly.utils.createSvgElement("g", {}, null);
  this.multiDragSurfaceGroup_ = group;

  this.draggingBlock_.clearTransformAttributes_();
  group.appendChild(this.draggingBlock_.getSvgRoot());
  for (let i = 0; i < this.additionalDraggingBlocks_.length; i++) {
    const block = this.additionalDraggingBlocks_[i];
    const start = this.additionalStartXY_[i];
    block.translate(start.x - this.startXY_.x, start.y - this.startXY_.y);
    group.appendChild(block.getSvgRoot());
  }

  surface.translateSurface(this.startXY_.x, this.startXY_.y);
  surface.setBlocksAndShow(group);
};

/**
 * Return every selected script from the shared drag surface to the workspace.
 * Additional scripts return to their start coordinates so their normal move
 * events can place them at their final coordinates.
 * @param {!goog.math.Coordinate} primaryXY Final primary-script coordinate.
 * @private
 */
Blockly.BlockDragger.prototype.moveSelectionOffDragSurface_ = function (
  primaryXY
) {
  const canvas = this.workspace_.getCanvas();
  this.draggingBlock_.translate(primaryXY.x, primaryXY.y);
  canvas.appendChild(this.draggingBlock_.getSvgRoot());
  for (let i = 0; i < this.additionalDraggingBlocks_.length; i++) {
    const block = this.additionalDraggingBlocks_[i];
    const start = this.additionalStartXY_[i];
    block.translate(start.x, start.y);
    canvas.appendChild(block.getSvgRoot());
  }
  this.workspace_.blockDragSurface_.clearAndHide();
  this.multiDragSurfaceGroup_ = null;
};

/**
 * Execute a step of block dragging, based on the given event.  Update the
 * display accordingly.
 * @param {!Event} e The most recent move event.
 * @param {!goog.math.Coordinate} currentDragDeltaXY How far the pointer has
 *     moved from the position at the start of the drag, in pixel units.
 * @package
 * @return {boolean} True if the event should be propagated, false if not.
 */
Blockly.BlockDragger.prototype.dragBlock = function (e, currentDragDeltaXY) {
  const delta = this.pixelsToWorkspaceUnits_(currentDragDeltaXY);
  const newLoc = goog.math.Coordinate.sum(this.startXY_, delta);

  this.draggingBlock_.moveDuringDrag(newLoc);
  if (!this.multiDragSurfaceGroup_) {
    for (let i = 0; i < this.additionalDraggingBlocks_.length; i++) {
      const start = this.additionalStartXY_[i];
      this.additionalDraggingBlocks_[i].translate(
        start.x + delta.x,
        start.y + delta.y
      );
    }
  }
  this.dragIcons_(delta);

  this.deleteArea_ = this.workspace_.isDeleteArea(e);
  const isOutside = !this.workspace_.isInsideBlocksArea(e);
  this.draggedConnectionManager_.update(delta, this.deleteArea_, isOutside);
  if (isOutside !== this.wasOutside_) {
    this.fireDragOutsideEvent_(isOutside);
    this.wasOutside_ = isOutside;
  }

  this.updateCursorDuringBlockDrag_(isOutside);
  return isOutside;
};

/**
 * Finish a block drag and put the block back on the workspace.
 * @param {!Event} e The mouseup/touchend event.
 * @param {!goog.math.Coordinate} currentDragDeltaXY How far the pointer has
 *     moved from the position at the start of the drag, in pixel units.
 * @package
 */
Blockly.BlockDragger.prototype.endBlockDrag = function (e, currentDragDeltaXY) {
  let procCodeBeingDeleted, ws;
  // Make sure internal state is fresh.
  this.dragBlock(e, currentDragDeltaXY);
  this.dragIconData_ = [];
  const isOutside = this.wasOutside_;
  this.fireEndDragEvent_(isOutside);
  this.draggingBlock_.setMouseThroughStyle(false);

  Blockly.BlockAnimations.disconnectUiStop();

  const delta = this.pixelsToWorkspaceUnits_(currentDragDeltaXY);
  const newLoc = goog.math.Coordinate.sum(this.startXY_, delta);
  if (this.multiDragSurfaceGroup_) {
    this.moveSelectionOffDragSurface_(newLoc);
  } else {
    this.draggingBlock_.moveOffDragSurface_(newLoc);
  }

  // Scratch-specific: note possible illegal definition deletion for rollback below.
  const isDeletingProcDef =
    this.wouldDeleteBlock_ &&
    this.draggingBlock_.type == Blockly.PROCEDURES_DEFINITION_BLOCK_TYPE;
  if (isDeletingProcDef) {
    procCodeBeingDeleted = this.draggingBlock_
      .getInput("custom_block")
      .connection.targetBlock()
      .getProcCode();
  }

  const deleted = this.maybeDeleteBlock_();
  if (!deleted) {
    // These are expensive and don't need to be done if we're deleting.
    this.draggingBlock_.moveConnections_(delta.x, delta.y);
    this.draggingBlock_.setDragging(false);
    this.fireMoveEvent_();
    if (this.draggedConnectionManager_.wouldConnectBlock()) {
      // Applying connections also rerenders the relevant blocks.
      this.draggedConnectionManager_.applyConnections();
    } else {
      this.draggingBlock_.render();
    }
    this.draggingBlock_.scheduleSnapAndBump();
    for (let i = 0; i < this.additionalDraggingBlocks_.length; i++) {
      const additionalBlock = this.additionalDraggingBlocks_[i];
      const start = this.additionalStartXY_[i];
      additionalBlock.translate(start.x, start.y);
      additionalBlock.setDragging(false);
      additionalBlock.moveBy(delta.x, delta.y);
    }
    this.fitGroupAroundBlocks_(
      [this.draggingBlock_].concat(this.additionalDraggingBlocks_)
    );
  } else {
    for (let i = 0; i < this.additionalDraggingBlocks_.length; i++) {
      const additionalBlock = this.additionalDraggingBlocks_[i];
      if (additionalBlock.workspace && additionalBlock.isDeletable()) {
        additionalBlock.dispose(false, true);
      } else if (additionalBlock.workspace) {
        const start = this.additionalStartXY_[i];
        additionalBlock.translate(start.x, start.y);
        additionalBlock.setDragging(false);
      }
    }
  }
  this.workspace_.setResizesEnabled(true);

  const toolbox = this.workspace_.getToolbox();
  if (toolbox) {
    const style = this.draggingBlock_.isDeletable()
      ? "blocklyToolboxDelete"
      : "blocklyToolboxGrab";
    toolbox.removeStyle(style);
  }
  if (this.workspace_.refreshMultiSelection) {
    this.workspace_.refreshMultiSelection();
  }
  if (this.workspace_.clearMultiSelectionAfterAction) {
    this.workspace_.clearMultiSelectionAfterAction();
  }
  Blockly.Events.setGroup(false);

  if (isOutside) {
    ws = this.workspace_;
    // Reset a drag to outside of scratch-blocks
    setTimeout(function () {
      ws.undo();
    });
  }

  // Scratch-specific: roll back deletes that create call blocks with defines.
  // Have to wait for connections to be re-established, so put in setTimeout.
  // Only do this if we deleted a proc def.
  if (isDeletingProcDef) {
    ws = this.workspace_;
    setTimeout(function () {
      const allBlocks = ws.getAllBlocks();
      for (let i = 0; i < allBlocks.length; i++) {
        const block = allBlocks[i];
        if (block.type == Blockly.PROCEDURES_CALL_BLOCK_TYPE) {
          const procCode = block.getProcCode();
          // Check for call blocks with no associated define block.
          if (procCode === procCodeBeingDeleted) {
            alert(Blockly.Msg.PROCEDURE_USED);
            ws.undo();
            return; // There can only be one define deletion at a time.
          }
        }
      }
      // The proc deletion was valid, update the toolbox.
      ws.refreshToolboxSelection_();
    });
  }
};

/**
 * Adopt all moved stacks into the group under the primary stack's top-left
 * corner, expanding it around their combined bounds.
 * @param {!Array.<!Blockly.BlockSvg>} blocks Moved top-level stacks.
 * @private
 */
Blockly.BlockDragger.prototype.fitGroupAroundBlocks_ = function (blocks) {
  // Ownership changes only after an explicit drag, never during a lookup or
  // while block rendering and group bounds are temporarily out of sync.
  for (let i = 0; i < blocks.length; i++) {
    const owner = this.workspace_.getGroupForBlock(blocks[i].id);
    if (
      owner &&
      !owner.collapsed &&
      (blocks[i].getParent() || !owner.containsBlock(blocks[i]))
    ) {
      const event = new Blockly.Events.GroupChange(owner);
      event.recordOld(owner);
      owner.blockIds.splice(owner.blockIds.indexOf(blocks[i].id), 1);
      event.recordNew(owner);
      Blockly.Events.fire(event);
    }
  }
  const primary = blocks[0].getRootBlock();
  if (primary !== blocks[0]) return;
  const bounds = primary.getBoundingRectangle();
  const groups = this.workspace_.getGroups().slice().reverse();
  let destination = null;
  for (let i = 0; i < groups.length; i++) {
    const group = groups[i];
    const overlapsBody =
      bounds.bottomRight.x >= group.x &&
      bounds.topLeft.x <= group.x + group.width &&
      bounds.bottomRight.y >= group.y + 32 &&
      bounds.topLeft.y <= group.y + group.height;
    if (!group.collapsed && overlapsBody) {
      destination = group;
      break;
    }
  }
  if (!destination) {
    return;
  }
  const adopted = [];
  for (let i = 0; i < blocks.length; i++) {
    const block = blocks[i].getRootBlock();
    if (
      block === blocks[i] &&
      !this.workspace_.getGroupForBlock(block.id, destination)
    ) {
      adopted.push(block);
    }
  }
  destination.fitBlocks(adopted);
};

/**
 * Fire an event when the dragged blocks move outside or back into the blocks workspace
 * @param {?boolean} isOutside True if the drag is going outside the visible area.
 * @private
 */
Blockly.BlockDragger.prototype.fireDragOutsideEvent_ = function (isOutside) {
  const event = new Blockly.Events.DragBlockOutside(this.draggingBlock_);
  event.isOutside = isOutside;
  Blockly.Events.fire(event);
};

/**
 * Fire an end drag event at the end of a block drag.
 * @param {?boolean} isOutside True if the drag is going outside the visible area.
 * @private
 */
Blockly.BlockDragger.prototype.fireEndDragEvent_ = function (isOutside) {
  const event = new Blockly.Events.EndBlockDrag(this.draggingBlock_, isOutside);
  if (isOutside && this.additionalDraggingBlocks_.length) {
    event.xmls = [this.draggingBlock_]
      .concat(this.additionalDraggingBlocks_)
      .map(function (block) {
        return Blockly.Xml.blockToDomWithXY(block, true);
      });
  }
  Blockly.Events.fire(event);
};

/**
 * Fire a move event at the end of a block drag.
 * @private
 */
Blockly.BlockDragger.prototype.fireMoveEvent_ = function () {
  const event = new Blockly.Events.BlockMove(this.draggingBlock_);
  const ws = this.workspace_;
  event.oldCoordinate = ws.RTL
    ? new goog.math.Coordinate(ws.getWidth() - this.startXY_.x, this.startXY_.y)
    : this.startXY_;
  event.recordNew();
  Blockly.Events.fire(event);
};

/**
 * Shut the trash can and, if necessary, delete the dragging block.
 * Should be called at the end of a block drag.
 * @return {boolean} whether the block was deleted.
 * @private
 */
Blockly.BlockDragger.prototype.maybeDeleteBlock_ = function () {
  const trashcan = this.workspace_.trashcan;

  if (this.wouldDeleteBlock_) {
    if (trashcan) {
      goog.Timer.callOnce(trashcan.close, 100, trashcan);
    }
    // Fire a move event, so we know where to go back to for an undo.
    this.fireMoveEvent_();
    this.draggingBlock_.dispose(false, true);
  } else if (trashcan) {
    // Make sure the trash can is closed.
    trashcan.close();
  }
  return this.wouldDeleteBlock_;
};

/**
 * Update the cursor (and possibly the trash can lid) to reflect whether the
 * dragging block would be deleted if released immediately.
 * @param {boolean} isOutside True if the cursor is outside of the blocks workspace
 * @private
 */
Blockly.BlockDragger.prototype.updateCursorDuringBlockDrag_ = function (
  isOutside
) {
  this.wouldDeleteBlock_ = this.draggedConnectionManager_.wouldDeleteBlock();
  const trashcan = this.workspace_.trashcan;
  if (this.wouldDeleteBlock_) {
    this.draggingBlock_.setDeleteStyle(true);
    if (this.deleteArea_ == Blockly.DELETE_AREA_TRASH && trashcan) {
      trashcan.setOpen_(true);
    }
  } else {
    this.draggingBlock_.setDeleteStyle(false);
    if (trashcan) {
      trashcan.setOpen_(false);
    }
  }

  if (isOutside) {
    // Let mouse events through to GUI
    this.draggingBlock_.setMouseThroughStyle(true);
  } else {
    this.draggingBlock_.setMouseThroughStyle(false);
  }
};

/**
 * Convert a coordinate object from pixels to workspace units, including a
 * correction for mutator workspaces.
 * This function does not consider differing origins.  It simply scales the
 * input's x and y values.
 * @param {!goog.math.Coordinate} pixelCoord A coordinate with x and y values
 *     in css pixel units.
 * @return {!goog.math.Coordinate} The input coordinate divided by the workspace
 *     scale.
 * @private
 */
Blockly.BlockDragger.prototype.pixelsToWorkspaceUnits_ = function (pixelCoord) {
  let result = new goog.math.Coordinate(
    pixelCoord.x / this.workspace_.scale,
    pixelCoord.y / this.workspace_.scale
  );
  if (this.workspace_.isMutator) {
    // If we're in a mutator, its scale is always 1, purely because of some
    // oddities in our rendering optimizations.  The actual scale is the same as
    // the scale on the parent workspace.
    // Fix that for dragging.
    const mainScale = this.workspace_.options.parentWorkspace.scale;
    result = result.scale(1 / mainScale);
  }
  return result;
};

/**
 * Move all of the icons connected to this drag.
 * @param {!goog.math.Coordinate} dxy How far to move the icons from their
 *     original positions, in workspace units.
 * @private
 */
Blockly.BlockDragger.prototype.dragIcons_ = function (dxy) {
  // Moving icons moves their associated bubbles.
  for (let i = 0; i < this.dragIconData_.length; i++) {
    const data = this.dragIconData_[i];
    data.icon.setIconLocation(goog.math.Coordinate.sum(data.location, dxy));
  }
};
