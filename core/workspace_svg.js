/**
 * @license
 * Visual Blocks Editor
 *
 * Copyright 2014 Google Inc.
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
 * @fileoverview Object representing a workspace rendered as SVG.
 * @author fraser@google.com (Neil Fraser)
 */

import goog from "../closure-library/closure/goog/base.js";
import Blockly from "./blockly_namespace.js";
import "./colours.js";
import "./connection_db.js";
import "./constants.js";
import "./data_category.js";
import "./dropdowndiv.js";
import "./block_events.js";
import "./gesture.js";
import "./grid.js";
import "./options.js";
import "./scratch_blocks_utils.js";
import "./scrollbar.js";
import "./touch.js";
import "./trashcan.js";
import "./workspace.js";
import "./workspace_audio.js";
import "./workspace_comment.js";
import "./workspace_comment_svg.js";
import "./workspace_comment_render_svg.js";
import "./workspace_drag_surface_svg.js";
import "./xml.js";
import "./zoom_controls.js";
import "./intersection_observer.js";
import "../closure-library/closure/goog/array/array.js";
import "../closure-library/closure/goog/dom/dom.js";
import "../closure-library/closure/goog/math/coordinate.js";
import "../closure-library/closure/goog/useragent/useragent.js";
import "../closure-library/closure/goog/math/rect.js";

// TODO(scr): Fix circular dependencies
//goog.require('Blockly.BlockSvg');
//goog.require('Blockly.VerticalFlyout');

/**
 * Class for a workspace.  This is an onscreen area with optional trashcan,
 * scrollbars, bubbles, and dragging.
 * @param {!Blockly.Options} options Dictionary of options.
 * @param {Blockly.BlockDragSurfaceSvg=} opt_blockDragSurface Drag surface for
 *     blocks.
 * @param {Blockly.WorkspaceDragSurfaceSvg=} opt_wsDragSurface Drag surface for
 *     the workspace.
 * @extends {Blockly.Workspace}
 * @constructor
 */
Blockly.WorkspaceSvg = function (
  options,
  opt_blockDragSurface,
  opt_wsDragSurface
) {
  Blockly.WorkspaceSvg.superClass_.constructor.call(this, options);
  this.getMetrics =
    options.getMetrics || Blockly.WorkspaceSvg.getTopLevelWorkspaceMetrics_;
  this.setMetrics =
    options.setMetrics || Blockly.WorkspaceSvg.setTopLevelWorkspaceMetrics_;

  Blockly.ConnectionDB.init(this);

  if (opt_blockDragSurface) {
    this.blockDragSurface_ = opt_blockDragSurface;
  }

  if (opt_wsDragSurface) {
    this.workspaceDragSurface_ = opt_wsDragSurface;
  }

  this.useWorkspaceDragSurface_ =
    this.workspaceDragSurface_ && Blockly.utils.is3dSupported();

  /**
   * List of currently highlighted blocks.  Block highlighting is often used to
   * visually mark blocks currently being executed.
   * @type !Array.<!Blockly.BlockSvg>
   * @private
   */
  this.highlightedBlocks_ = [];

  /**
   * Object in charge of loading, storing, and playing audio for a workspace.
   * @type {Blockly.WorkspaceAudio}
   * @private
   */
  this.audioManager_ = new Blockly.WorkspaceAudio(options.parentWorkspace);

  /**
   * This workspace's grid object or null.
   * @type {Blockly.Grid}
   * @private
   */
  this.grid_ = this.options.gridPattern
    ? new Blockly.Grid(options.gridPattern, options.gridOptions)
    : null;

  this.registerToolboxCategoryCallback(
    Blockly.VARIABLE_CATEGORY_NAME,
    Blockly.DataCategory
  );
  this.registerToolboxCategoryCallback(
    Blockly.PROCEDURE_CATEGORY_NAME,
    Blockly.Procedures.flyoutCategory
  );

  this.initialProcedureReturnTypes_ = null;
  this.procedureReturnChangeTimeout_ = null;
  this.checkProcedureReturnAfterGesture_ = false;

  /**
   * Last known mouse position in workspace coordinates.
   * Used to paste blocks at the cursor location.
   * @type {goog.math.Coordinate}
   * @private
   */
  this.lastMouseXY_ = null;

  /**
   * Last known mouse position in client coordinates.
   * Used to initiate drag after paste.
   * @type {goog.math.Coordinate}
   * @private
   */
  this.lastMouseClientXY_ = null;

  /**
   * Top-level block stacks in the current multi-selection.
   * @type {!Array.<!Blockly.BlockSvg>}
   * @private
   */
  this.selectedBlocks_ = [];

  /** @type {!Array.<!Blockly.BlockSvg>} @private */
  this.selectedIndividualBlocks_ = [];

  /** @type {!Array.<!SVGElement>} @private */
  this.individualSelectionOutlines_ = [];

  /** @type {boolean} @private */
  this.selectingIndividualBlocks_ = false;

  /** @type {SVGElement} @private */
  this.selectionRect_ = null;

  /** @type {SVGPoint} @private */
  this.selectionTestPoint_ = null;
};
goog.inherits(Blockly.WorkspaceSvg, Blockly.Workspace);

/**
 * A wrapper function called when a resize event occurs.
 * You can pass the result to `unbindEvent_`.
 * @type {Array.<!Array>}
 */
Blockly.WorkspaceSvg.prototype.resizeHandlerWrapper_ = null;

/**
 * The render status of an SVG workspace.
 * Returns `false` for headless workspaces and true for instances of
 * `Blockly.WorkspaceSvg`.
 * @type {boolean}
 */
Blockly.WorkspaceSvg.prototype.rendered = true;

/**
 * Whether the workspace is visible.  False if the workspace has been hidden
 * by calling `setVisible(false)`.
 * @type {boolean}
 * @private
 */
Blockly.WorkspaceSvg.prototype.isVisible_ = true;

/**
 * Is this workspace the surface for a flyout?
 * @type {boolean}
 */
Blockly.WorkspaceSvg.prototype.isFlyout = false;

/**
 * Is this workspace the surface for a mutator?
 * @type {boolean}
 * @package
 */
Blockly.WorkspaceSvg.prototype.isMutator = false;

/**
 * Whether this workspace has resizes enabled.
 * Disable during batch operations for a performance improvement.
 * @type {boolean}
 * @private
 */
Blockly.WorkspaceSvg.prototype.resizesEnabled_ = true;

/**
 * Whether this workspace has toolbox/flyout refreshes enabled.
 * Disable during batch operations for a performance improvement.
 * @type {boolean}
 * @private
 */
Blockly.WorkspaceSvg.prototype.toolboxRefreshEnabled_ = true;

/**
 * Current horizontal scrolling offset in pixel units.
 * @type {number}
 */
Blockly.WorkspaceSvg.prototype.scrollX = 0;

/**
 * Current vertical scrolling offset in pixel units.
 * @type {number}
 */
Blockly.WorkspaceSvg.prototype.scrollY = 0;

/**
 * Horizontal scroll value when scrolling started in pixel units.
 * @type {number}
 */
Blockly.WorkspaceSvg.prototype.startScrollX = 0;

/**
 * Vertical scroll value when scrolling started in pixel units.
 * @type {number}
 */
Blockly.WorkspaceSvg.prototype.startScrollY = 0;

/**
 * Distance from mouse to object being dragged.
 * @type {goog.math.Coordinate}
 * @private
 */
Blockly.WorkspaceSvg.prototype.dragDeltaXY_ = null;

/**
 * Current scale.
 * @type {number}
 */
Blockly.WorkspaceSvg.prototype.scale = 1;

/**
 * The workspace's trashcan (if any).
 * @type {Blockly.Trashcan}
 */
Blockly.WorkspaceSvg.prototype.trashcan = null;

/**
 * This workspace's scrollbars, if they exist.
 * @type {Blockly.ScrollbarPair}
 */
Blockly.WorkspaceSvg.prototype.scrollbar = null;

/**
 * The current gesture in progress on this workspace, if any.
 * @type {Blockly.Gesture}
 * @private
 */
Blockly.WorkspaceSvg.prototype.currentGesture_ = null;

/**
 * This workspace's surface for dragging blocks, if it exists.
 * @type {Blockly.BlockDragSurfaceSvg}
 * @private
 */
Blockly.WorkspaceSvg.prototype.blockDragSurface_ = null;

/**
 * This workspace's drag surface, if it exists.
 * @type {Blockly.WorkspaceDragSurfaceSvg}
 * @private
 */
Blockly.WorkspaceSvg.prototype.workspaceDragSurface_ = null;

/**
 * Whether to move workspace to the drag surface when it is dragged.
 * True if it should move, false if it should be translated directly.
 * @type {boolean}
 * @private
 */
Blockly.WorkspaceSvg.prototype.useWorkspaceDragSurface_ = false;

/**
 * Whether the drag surface is actively in use. When true, calls to
 * translate will translate the drag surface instead of the translating the
 * workspace directly.
 * This is set to true in setupDragSurface and to false in resetDragSurface.
 * @type {boolean}
 * @private
 */
Blockly.WorkspaceSvg.prototype.isDragSurfaceActive_ = false;

/**
 * The first parent div with 'injectionDiv' in the name, or null if not set.
 * Access this with getInjectionDiv.
 * @type {!Element}
 * @private
 */
Blockly.WorkspaceSvg.prototype.injectionDiv_ = null;

/**
 * Last known position of the page scroll.
 * This is used to determine whether we have recalculated screen coordinate
 * stuff since the page scrolled.
 * @type {!goog.math.Coordinate}
 * @private
 */
Blockly.WorkspaceSvg.prototype.lastRecordedPageScroll_ = null;

/**
 * Map from function names to callbacks, for deciding what to do when a button
 * is clicked.
 * @type {!Object.<string, function(!Blockly.FlyoutButton)>}
 * @private
 */
Blockly.WorkspaceSvg.prototype.flyoutButtonCallbacks_ = {};

/**
 * Map from function names to callbacks, for deciding what to do when a custom
 * toolbox category is opened.
 * @type {!Object.<string, function(!Blockly.Workspace):!Array.<!Element>>}
 * @private
 */
Blockly.WorkspaceSvg.prototype.toolboxCategoryCallbacks_ = {};

/**
 * Inverted screen CTM, for use in mouseToSvg.
 * @type {SVGMatrix}
 * @private
 */
Blockly.WorkspaceSvg.prototype.inverseScreenCTM_ = null;

/**
 * Inverted screen CTM is dirty.
 * @type {Boolean}
 * @private
 */
Blockly.WorkspaceSvg.prototype.inverseScreenCTMDirty_ = true;

/**
 * Getter for the inverted screen CTM.
 * @return {SVGMatrix} The matrix to use in mouseToSvg
 */
Blockly.WorkspaceSvg.prototype.getInverseScreenCTM = function () {
  // Defer getting the screen CTM until we actually need it, this should
  // avoid forced reflows from any calls to updateInverseScreenCTM.
  if (this.inverseScreenCTMDirty_) {
    const ctm = this.getParentSvg().getScreenCTM();
    if (ctm) {
      this.inverseScreenCTM_ = ctm.inverse();
      this.inverseScreenCTMDirty_ = false;
    }
  }

  return this.inverseScreenCTM_;
};

/**
 * Getter for isVisible
 * @return {boolean} Whether the workspace is visible.  False if the workspace has been hidden
 * by calling `setVisible(false)`.
 */
Blockly.WorkspaceSvg.prototype.isVisible = function () {
  return this.isVisible_;
};

/**
 * Mark the inverse screen CTM as dirty.
 */
Blockly.WorkspaceSvg.prototype.updateInverseScreenCTM = function () {
  this.inverseScreenCTMDirty_ = true;
};

/**
 * Return the absolute coordinates of the top-left corner of this element,
 * scales that after canvas SVG element, if it's a descendant.
 * The origin (0,0) is the top-left corner of the Blockly SVG.
 * @param {!Element} element Element to find the coordinates of.
 * @return {!goog.math.Coordinate} Object with .x and .y properties.
 * @private
 */
Blockly.WorkspaceSvg.prototype.getSvgXY = function (element) {
  let x = 0;
  let y = 0;
  let scale = 1;
  if (
    goog.dom.contains(this.getCanvas(), element) ||
    goog.dom.contains(this.getBubbleCanvas(), element)
  ) {
    // Before the SVG canvas, scale the coordinates.
    scale = this.scale;
  }
  do {
    // Loop through this block and every parent.
    const xy = Blockly.utils.getRelativeXY(element);
    if (element == this.getCanvas() || element == this.getBubbleCanvas()) {
      // After the SVG canvas, don't scale the coordinates.
      scale = 1;
    }
    x += xy.x * scale;
    y += xy.y * scale;
    element = element.parentNode;
  } while (element && element != this.getParentSvg());
  return new goog.math.Coordinate(x, y);
};

/**
 * Return the position of the workspace origin relative to the injection div
 * origin in pixels.
 * The workspace origin is where a block would render at position (0, 0).
 * It is not the upper left corner of the workspace SVG.
 * @return {!goog.math.Coordinate} Offset in pixels.
 * @package
 */
Blockly.WorkspaceSvg.prototype.getOriginOffsetInPixels = function () {
  return Blockly.utils.getInjectionDivXY_(this.svgBlockCanvas_);
};

/**
 * Return the injection div that is a parent of this workspace.
 * Walks the DOM the first time it's called, then returns a cached value.
 * @return {!Element} The first parent div with 'injectionDiv' in the name.
 * @package
 */
Blockly.WorkspaceSvg.prototype.getInjectionDiv = function () {
  // NB: it would be better to pass this in at createDom, but is more likely to
  // break existing uses of Blockly.
  if (!this.injectionDiv_) {
    let element = this.svgGroup_;
    while (element) {
      if (element.classList.contains("injectionDiv")) {
        this.injectionDiv_ = element;
        break;
      }
      element = element.parentNode;
    }
  }
  return this.injectionDiv_;
};

/**
 * Save resize handler data so we can delete it later in dispose.
 * @param {!Array.<!Array>} handler Data that can be passed to unbindEvent_.
 */
Blockly.WorkspaceSvg.prototype.setResizeHandlerWrapper = function (handler) {
  this.resizeHandlerWrapper_ = handler;
};

/**
 * Create the workspace DOM elements.
 * @param {string=} opt_backgroundClass Either 'blocklyMainBackground' or
 *     'blocklyMutatorBackground'.
 * @return {!Element} The workspace's SVG group.
 */
Blockly.WorkspaceSvg.prototype.createDom = function (opt_backgroundClass) {
  /**
   * <g class="blocklyWorkspace">
   *   <rect class="blocklyMainBackground" height="100%" width="100%"></rect>
   *   [Trashcan and/or flyout may go here]
   *   <g class="blocklyBlockCanvas"></g>
   *   <g class="blocklyBubbleCanvas"></g>
   * </g>
   * @type {SVGElement}
   */
  this.svgGroup_ = Blockly.utils.createSvgElement(
    "g",
    { class: "blocklyWorkspace" },
    null
  );

  // Note that a <g> alone does not receive mouse events--it must have a
  // valid target inside it.  If no background class is specified, as in the
  // flyout, the workspace will not receive mouse events.
  if (opt_backgroundClass) {
    /** @type {SVGElement} */
    this.svgBackground_ = Blockly.utils.createSvgElement(
      "rect",
      { height: "100%", width: "100%", class: opt_backgroundClass },
      this.svgGroup_
    );

    if (opt_backgroundClass == "blocklyMainBackground" && this.grid_) {
      this.svgBackground_.style.fill =
        "url(#" + this.grid_.getPatternId() + ")";
    }
  }
  /** @type {SVGElement} */
  this.svgBlockCanvas_ = Blockly.utils.createSvgElement(
    "g",
    { class: "blocklyBlockCanvas" },
    this.svgGroup_,
    this
  );
  /** @type {SVGElement} */
  this.svgBubbleCanvas_ = Blockly.utils.createSvgElement(
    "g",
    { class: "blocklyBubbleCanvas" },
    this.svgGroup_,
    this
  );
  let bottom = Blockly.Scrollbar.scrollbarThickness;
  if (this.options.hasTrashcan) {
    bottom = this.addTrashcan_(bottom);
  }
  if (this.options.zoomOptions && this.options.zoomOptions.controls) {
    this.addZoomControls_(bottom);
  }

  if (!this.isFlyout) {
    Blockly.bindEventWithChecks_(
      this.svgGroup_,
      "mousedown",
      this,
      this.onMouseDown_
    );
    if (this.options.zoomOptions && this.options.zoomOptions.wheel) {
      // Mouse-wheel.
      Blockly.bindEventWithChecks_(
        this.svgGroup_,
        "wheel",
        this,
        this.onMouseWheel_
      );
      if (this.blockDragSurface_) {
        Blockly.bindEventWithChecks_(
          this.blockDragSurface_.getSvgRoot(),
          "wheel",
          this,
          this.onMouseWheel_
        );
      }
    }
    // Track mouse position for paste-at-cursor.
    Blockly.bindEventWithChecks_(
      this.svgGroup_,
      "mousemove",
      this,
      this.onMouseMoveTrack_
    );
    // Track mouse position globally so paste always has a fresh position,
    // even if the mouse hasn't moved over the workspace recently.
    this.onMouseMoveTrackDocHandler_ = this.onMouseMoveTrackDoc_.bind(this);
    document.addEventListener("mousemove", this.onMouseMoveTrackDocHandler_);
    this.clearSelectionDocHandler_ =
      this.clearSelectionFromDocument_.bind(this);
    document.addEventListener("mousedown", this.clearSelectionDocHandler_);
  }

  this.intersectionObserver = new Blockly.IntersectionObserver(this);

  // Determine if there needs to be a category tree, or a simple list of
  // blocks.  This cannot be changed later, since the UI is very different.
  if (this.options.hasCategories) {
    /**
     * @type {Blockly.Toolbox}
     * @private
     */
    this.toolbox_ = new Blockly.Toolbox(this);
  }
  if (this.grid_) {
    this.grid_.update(this.scale);
  }
  this.recordCachedAreas();
  return this.svgGroup_;
};

/**
 * Dispose of this workspace.
 * Unlink from all DOM elements to prevent memory leaks.
 */
Blockly.WorkspaceSvg.prototype.dispose = function () {
  // Stop rerendering.
  this.rendered = false;
  if (this.currentGesture_) {
    this.currentGesture_.cancel();
  }
  this.clearMultiSelection();
  if (this.intersectionObserver) {
    this.intersectionObserver.dispose();
    this.intersectionObserver = null;
  }
  Blockly.WorkspaceSvg.superClass_.dispose.call(this);
  if (this.svgGroup_) {
    if (this.svgGroup_) this.svgGroup_.remove();
    this.svgGroup_ = null;
  }
  this.svgBlockCanvas_ = null;
  this.svgBubbleCanvas_ = null;
  if (this.toolbox_) {
    this.toolbox_.dispose();
    this.toolbox_ = null;
  }
  if (this.flyout_) {
    this.flyout_.dispose();
    this.flyout_ = null;
  }
  if (this.trashcan) {
    this.trashcan.dispose();
    this.trashcan = null;
  }
  if (this.scrollbar) {
    this.scrollbar.dispose();
    this.scrollbar = null;
  }
  if (this.zoomControls_) {
    this.zoomControls_.dispose();
    this.zoomControls_ = null;
  }

  if (this.audioManager_) {
    this.audioManager_.dispose();
    this.audioManager_ = null;
  }

  if (this.grid_) {
    this.grid_.dispose();
    this.grid_ = null;
  }

  if (this.toolboxCategoryCallbacks_) {
    this.toolboxCategoryCallbacks_ = null;
  }
  if (this.flyoutButtonCallbacks_) {
    this.flyoutButtonCallbacks_ = null;
  }
  if (!this.options.parentWorkspace) {
    // Top-most workspace.  Dispose of the div that the
    // SVG is injected into (i.e. injectionDiv).
    this.getParentSvg().parentNode.remove();
  }
  if (this.resizeHandlerWrapper_) {
    Blockly.unbindEvent_(this.resizeHandlerWrapper_);
    this.resizeHandlerWrapper_ = null;
  }
  if (this.onMouseMoveTrackDocHandler_) {
    document.removeEventListener("mousemove", this.onMouseMoveTrackDocHandler_);
    this.onMouseMoveTrackDocHandler_ = null;
  }
  if (this.clearSelectionDocHandler_) {
    document.removeEventListener("mousedown", this.clearSelectionDocHandler_);
    this.clearSelectionDocHandler_ = null;
  }
  if (this.procedureReturnChangeTimeout_) {
    clearTimeout(this.procedureReturnChangeTimeout_);
  }
};

/**
 * Obtain a newly created block.
 * @param {?string} prototypeName Name of the language object containing
 *     type-specific functions for this block.
 * @param {string=} opt_id Optional ID.  Use this ID if provided, otherwise
 *     create a new ID.
 * @return {!Blockly.BlockSvg} The created block.
 */
Blockly.WorkspaceSvg.prototype.newBlock = function (prototypeName, opt_id) {
  return new Blockly.BlockSvg(this, prototypeName, opt_id);
};

/**
 * Add a trashcan.
 * @param {number} bottom Distance from workspace bottom to bottom of trashcan.
 * @return {number} Distance from workspace bottom to the top of trashcan.
 * @private
 */
Blockly.WorkspaceSvg.prototype.addTrashcan_ = function (bottom) {
  /** @type {Blockly.Trashcan} */
  this.trashcan = new Blockly.Trashcan(this);
  const svgTrashcan = this.trashcan.createDom();
  this.svgGroup_.insertBefore(svgTrashcan, this.svgBlockCanvas_);
  return this.trashcan.init(bottom);
};

/**
 * Add zoom controls.
 * @param {number} bottom Distance from workspace bottom to bottom of controls.
 * @return {number} Distance from workspace bottom to the top of controls.
 * @private
 */
Blockly.WorkspaceSvg.prototype.addZoomControls_ = function (bottom) {
  /** @type {Blockly.ZoomControls} */
  this.zoomControls_ = new Blockly.ZoomControls(this);
  const svgZoomControls = this.zoomControls_.createDom();
  this.svgGroup_.appendChild(svgZoomControls);
  return this.zoomControls_.init(bottom);
};

/**
 * Add a flyout element in an element with the given tag name.
 * @param {string} tagName What type of tag the flyout belongs in.
 * @return {!Element} The element containing the flyout DOM.
 * @private
 */
Blockly.WorkspaceSvg.prototype.addFlyout_ = function (tagName) {
  const workspaceOptions = {
    disabledPatternId: this.options.disabledPatternId,
    parentWorkspace: this,
    RTL: this.RTL,
    oneBasedIndex: this.options.oneBasedIndex,
    toolboxPosition: this.options.toolboxPosition,
    stackGlowFilterId: this.options.stackGlowFilterId,
  };
  this.flyout_ = new Blockly.VerticalFlyout(workspaceOptions);
  this.flyout_.autoClose = false;

  // Return the element  so that callers can place it in their desired
  // spot in the DOM.  For example, mutator flyouts do not go in the same place
  // as main workspace flyouts.
  return this.flyout_.createDom(tagName);
};

/**
 * Getter for the flyout associated with this workspace.  This flyout may be
 * owned by either the toolbox or the workspace, depending on toolbox
 * configuration.  It will be null if there is no flyout.
 * @return {Blockly.Flyout} The flyout on this workspace.
 * @package
 */
Blockly.WorkspaceSvg.prototype.getFlyout = function () {
  if (this.flyout_) {
    return this.flyout_;
  }
  if (this.toolbox_) {
    return this.toolbox_.flyout_;
  }
  return null;
};

/**
 * Getter for the toolbox associated with this workspace, if one exists.
 * @return {Blockly.Toolbox} The toolbox on this workspace.
 * @package
 */
Blockly.WorkspaceSvg.prototype.getToolbox = function () {
  return this.toolbox_;
};

/**
 * Update items that use screen coordinate calculations
 * because something has changed (e.g. scroll position, window size).
 * @private
 */
Blockly.WorkspaceSvg.prototype.updateScreenCalculations_ = function () {
  this.updateInverseScreenCTM();
  this.recordCachedAreas();
};

/**
 * If enabled, resize the parts of the workspace that change when the workspace
 * contents (e.g. block positions) change.  This will also scroll the
 * workspace contents if needed.
 * @package
 */
Blockly.WorkspaceSvg.prototype.resizeContents = function () {
  if (!this.resizesEnabled_ || !this.rendered) {
    return;
  }
  if (this.scrollbar) {
    // TODO(picklesrus): Once rachel-fenichel's scrollbar refactoring
    // is complete, call the method that only resizes scrollbar
    // based on contents.
    this.scrollbar.resize();
  }
  this.updateInverseScreenCTM();
};

Blockly.WorkspaceSvg.prototype.queueIntersectionCheck = function () {
  if (this.intersectionObserver) {
    this.intersectionObserver.queueIntersectionCheck();
  }
};

/**
 * Call *before* modifying scripts.
 */
Blockly.WorkspaceSvg.prototype.procedureReturnsWillChange = function () {
  if (this.initialProcedureReturnTypes_) {
    // Already queued.
    return;
  }

  this.initialProcedureReturnTypes_ =
    Blockly.Procedures.getAllProcedureReturnTypes(this);

  if (this.currentGesture_) {
    this.checkProcedureReturnAfterGesture_ = true;
  } else {
    this.procedureReturnChangeTimeout_ = setTimeout(
      this.processProcedureReturnsChanged_.bind(this)
    );
  }
};

/**
 * @private
 */
Blockly.WorkspaceSvg.prototype.processProcedureReturnsChanged_ = function () {
  let procCode;
  const initialTypes = this.initialProcedureReturnTypes_;
  const finalTypes = Blockly.Procedures.getAllProcedureReturnTypes(this);

  this.initialProcedureReturnTypes_ = null;
  this.checkProcedureReturnAfterGesture_ = false;
  this.procedureReturnChangeTimeout_ = null;

  Blockly.Events.setGroup(true);
  for (const changedProcCode in finalTypes) {
    if (
      !Object.prototype.hasOwnProperty.call(initialTypes, changedProcCode) ||
      initialTypes[changedProcCode] === finalTypes[changedProcCode]
    ) {
      continue;
    }

    const prototype = Blockly.Procedures.getPrototypeBlock(
      changedProcCode,
      this
    );
    if (!prototype) continue;
    const oldPrototypeMutationDom = prototype.mutationToDom();
    const oldPrototypeMutation = Blockly.Xml.domToText(oldPrototypeMutationDom);
    prototype.return_ = finalTypes[changedProcCode];
    const newPrototypeMutationDom = prototype.mutationToDom();
    const newPrototypeMutation = Blockly.Xml.domToText(newPrototypeMutationDom);
    if (oldPrototypeMutation !== newPrototypeMutation) {
      Blockly.Events.fire(
        new Blockly.Events.BlockChange(
          prototype,
          "mutation",
          null,
          oldPrototypeMutation,
          newPrototypeMutation
        )
      );
    }
  }
  const topBlocks = this.getTopBlocks(false);
  for (let i = 0; i < topBlocks.length; i++) {
    const block = topBlocks[i];
    if (block.type !== Blockly.PROCEDURES_CALL_BLOCK_TYPE) continue;

    // After a gesture, we are called early enough that there could still be insertion markers.
    if (block.isInsertionMarker()) continue;

    // Because this block is a top block, it by definition won't have a parent, but if another
    // block is connected below, we should leave it unchanged instead of unplugging.
    if (block.getNextBlock()) continue;

    procCode = block.getProcCode();
    // If the procedure doesn't exist or is new, ignore it.
    if (
      !Object.prototype.hasOwnProperty.call(initialTypes, procCode) ||
      !Object.prototype.hasOwnProperty.call(finalTypes, procCode)
    ) {
      continue;
    }

    const actualReturnType = finalTypes[procCode];
    if (
      block.getReturn() !== actualReturnType &&
      // If user is allowed to override call block shape, only update the shape if the definition's
      // shape has actually changed.
      (!Blockly.Procedures.USER_CAN_CHANGE_CALL_TYPE ||
        initialTypes[procCode] !== actualReturnType)
    ) {
      Blockly.Procedures.changeReturnType(block, actualReturnType);
    }
  }
  Blockly.Events.setGroup(false);

  // Toolbox refresh can be slow, so only do when needed.
  let toolboxOutdated = false;
  for (const finalProcCode in finalTypes) {
    // If a current procedure existed but its type has changed, the toolbox must be updated.
    // If a new procedure was created, the toolbox is already updated elsewhere.
    if (
      Object.prototype.hasOwnProperty.call(finalTypes, finalProcCode) &&
      Object.prototype.hasOwnProperty.call(initialTypes, finalProcCode) &&
      initialTypes[finalProcCode] !== finalTypes[finalProcCode]
    ) {
      toolboxOutdated = true;
      break;
    }
  }
  if (toolboxOutdated) {
    this.refreshToolboxSelection_();
  }
};

/**
 * Resize and reposition all of the workspace chrome (toolbox,
 * trash, scrollbars etc.)
 * This should be called when something changes that
 * requires recalculating dimensions and positions of the
 * trash, zoom, toolbox, etc. (e.g. window resize).
 */
Blockly.WorkspaceSvg.prototype.resize = function () {
  if (this.toolbox_) {
    this.toolbox_.position();
  }
  if (this.flyout_) {
    this.flyout_.position();
  }
  if (this.trashcan) {
    this.trashcan.position();
  }
  if (this.zoomControls_) {
    this.zoomControls_.position();
  }
  if (this.scrollbar) {
    this.scrollbar.resize();
  }
  this.updateScreenCalculations_();
  this.queueIntersectionCheck();
};

/**
 * Resizes and repositions workspace chrome if the page has a new
 * scroll position.
 * @package
 */
Blockly.WorkspaceSvg.prototype.updateScreenCalculationsIfScrolled =
  function () {
    const currScroll = goog.dom.getDocumentScroll();
    if (
      !goog.math.Coordinate.equals(this.lastRecordedPageScroll_, currScroll)
    ) {
      this.lastRecordedPageScroll_ = currScroll;
      this.updateScreenCalculations_();
    }
  };

/**
 * Get the SVG element that forms the drawing surface.
 * @return {!Element} SVG element.
 */
Blockly.WorkspaceSvg.prototype.getCanvas = function () {
  return this.svgBlockCanvas_;
};

/**
 * Get the SVG element that forms the bubble surface.
 * @return {!SVGGElement} SVG element.
 */
Blockly.WorkspaceSvg.prototype.getBubbleCanvas = function () {
  return this.svgBubbleCanvas_;
};

/**
 * Get the SVG element that contains this workspace.
 * @return {!Element} SVG element.
 */
Blockly.WorkspaceSvg.prototype.getParentSvg = function () {
  if (this.cachedParentSvg_) {
    return this.cachedParentSvg_;
  }
  let element = this.svgGroup_;
  while (element) {
    if (element.tagName == "svg") {
      this.cachedParentSvg_ = element;
      return element;
    }
    element = element.parentNode;
  }
  return null;
};

/**
 * Translate this workspace to new coordinates.
 * @param {number} x Horizontal translation.
 * @param {number} y Vertical translation.
 */
Blockly.WorkspaceSvg.prototype.translate = function (x, y) {
  // Whole pixels so that the composited canvases are not rasterized again.
  x = Math.round(x);
  y = Math.round(y);
  if (this.useWorkspaceDragSurface_ && this.isDragSurfaceActive_) {
    this.workspaceDragSurface_.translateSurface(x, y);
  } else {
    const translation =
      "translate(" + x + "," + y + ") " + "scale(" + this.scale + ")";
    this.svgBlockCanvas_.setAttribute("transform", translation);
    this.svgBubbleCanvas_.setAttribute("transform", translation);
  }
  // Now update the block drag surface if we're using one.
  if (this.blockDragSurface_) {
    this.blockDragSurface_.translateAndScaleGroup(x, y, this.scale);
  }
  this.queueIntersectionCheck();
};

/**
 * Called at the end of a workspace drag to take the contents
 * out of the drag surface and put them back into the workspace SVG.
 * Does nothing if the workspace drag surface is not enabled.
 * @package
 */
Blockly.WorkspaceSvg.prototype.resetDragSurface = function () {
  // Don't do anything if we aren't using a drag surface.
  if (!this.useWorkspaceDragSurface_) {
    return;
  }

  this.isDragSurfaceActive_ = false;

  const trans = this.workspaceDragSurface_.getSurfaceTranslation();
  this.workspaceDragSurface_.clearAndHide(this.svgGroup_);
  const translation =
    "translate(" + trans.x + "," + trans.y + ") " + "scale(" + this.scale + ")";
  this.svgBlockCanvas_.setAttribute("transform", translation);
  this.svgBubbleCanvas_.setAttribute("transform", translation);
};

/**
 * Called at the beginning of a workspace drag to move contents of
 * the workspace to the drag surface.
 * Does nothing if the drag surface is not enabled.
 * @package
 */
Blockly.WorkspaceSvg.prototype.setupDragSurface = function () {
  // Don't do anything if we aren't using a drag surface.
  if (!this.useWorkspaceDragSurface_) {
    return;
  }

  // This can happen if the user starts a drag, mouses up outside of the
  // document where the mouseup listener is registered (e.g. outside of an
  // iframe) and then moves the mouse back in the workspace.  On mobile and ff,
  // we get the mouseup outside the frame. On chrome and safari desktop we do
  // not.
  if (this.isDragSurfaceActive_) {
    return;
  }

  this.isDragSurfaceActive_ = true;

  // Figure out where we want to put the canvas back.  The order
  // in the is important because things are layered.
  const previousElement = this.svgBlockCanvas_.previousSibling;
  const width = parseInt(this.getParentSvg().getAttribute("width"), 10);
  const height = parseInt(this.getParentSvg().getAttribute("height"), 10);
  const coord = Blockly.utils.getRelativeXY(this.svgBlockCanvas_);
  this.workspaceDragSurface_.setContentsAndShow(
    this.svgBlockCanvas_,
    this.svgBubbleCanvas_,
    previousElement,
    width,
    height,
    this.scale
  );
  this.workspaceDragSurface_.translateSurface(coord.x, coord.y);
};

/**
 * @return {?Blockly.BlockDragSurfaceSvg} This workspace's block drag surface,
 *     if one is in use.
 * @package
 */
Blockly.WorkspaceSvg.prototype.getBlockDragSurface = function () {
  return this.blockDragSurface_;
};

/**
 * Returns the horizontal offset of the workspace.
 * Intended for LTR/RTL compatibility in XML.
 * @return {number} Width.
 */
Blockly.WorkspaceSvg.prototype.getWidth = function () {
  const metrics = this.getMetrics();
  return metrics ? metrics.viewWidth / this.scale : 0;
};

/**
 * Toggles the visibility of the workspace.
 * Currently only intended for main workspace.
 * @param {boolean} isVisible True if workspace should be visible.
 */
Blockly.WorkspaceSvg.prototype.setVisible = function (isVisible) {
  if (!isVisible) this.clearMultiSelection();
  // Tell the scrollbar whether its container is visible so it can
  // tell when to hide itself.
  if (this.scrollbar) {
    this.scrollbar.setContainerVisible(isVisible);
  }

  // Tell the flyout whether its container is visible so it can
  // tell when to hide itself.
  if (this.getFlyout()) {
    this.getFlyout().setContainerVisible(isVisible);
  }

  this.getParentSvg().style.display = isVisible ? "block" : "none";
  if (this.toolbox_) {
    // Currently does not support toolboxes in mutators.
    this.toolbox_.HtmlDiv.style.display = isVisible ? "block" : "none";
  }
  if (isVisible) {
    this.render();
    // The window may have changed size while the workspace was hidden.
    // Resize recalculates scrollbar position, delete areas, etc.
    this.resize();
  } else {
    Blockly.hideChaff(true);
    Blockly.DropDownDiv.hideWithoutAnimation();
  }
  this.isVisible_ = isVisible;
};

/**
 * Render all blocks in workspace.
 */
Blockly.WorkspaceSvg.prototype.render = function () {
  // Generate list of all blocks.
  const blocks = this.getAllBlocks();
  // Render each block.
  for (let i = blocks.length - 1; i >= 0; i--) {
    blocks[i].render(false);
  }
};

/**
 * Was used back when block highlighting (for execution) and block selection
 * (for editing) were the same thing.
 * Any calls of this function can be deleted.
 * @deprecated October 2016
 */
Blockly.WorkspaceSvg.prototype.traceOn = function () {
  console.warn("Deprecated call to traceOn, delete this.");
};

/**
 * Highlight or unhighlight a block in the workspace.  Block highlighting is
 * often used to visually mark blocks currently being executed.
 * @param {?string} id ID of block to highlight/unhighlight,
 *   or null for no block (used to unhighlight all blocks).
 * @param {boolean=} opt_state If undefined, highlight specified block and
 * automatically unhighlight all others.  If true or false, manually
 * highlight/unhighlight the specified block.
 */
Blockly.WorkspaceSvg.prototype.highlightBlock = function (id, opt_state) {
  let block;
  if (opt_state === undefined) {
    // Unhighlight all blocks.
    for (let i = 0; (block = this.highlightedBlocks_[i]); i++) {
      block.setHighlighted(false);
    }
    this.highlightedBlocks_.length = 0;
  }
  // Highlight/unhighlight the specified block.
  block = id ? this.getBlockById(id) : null;
  if (block) {
    const state = opt_state === undefined || opt_state;
    if (!state) {
      const blockIndex = this.highlightedBlocks_.indexOf(block);
      if (blockIndex !== -1) this.highlightedBlocks_.splice(blockIndex, 1);
    } else if (this.highlightedBlocks_.indexOf(block) == -1) {
      this.highlightedBlocks_.push(block);
    }
    block.setHighlighted(state);
  }
};

/**
 * Glow/unglow a block in the workspace.
 * @param {?string} id ID of block to find.
 * @param {boolean} isGlowingBlock Whether to glow the block.
 */
Blockly.WorkspaceSvg.prototype.glowBlock = function (id, isGlowingBlock) {
  let block = null;
  if (id) {
    block = this.getBlockById(id);
    if (!block) {
      throw "Tried to glow block that does not exist.";
    }
  }
  block.setGlowBlock(isGlowingBlock);
};

/**
 * Glow/unglow a stack in the workspace.
 * @param {?string} id ID of block which starts the stack.
 * @param {boolean} isGlowingStack Whether to glow the stack.
 */
Blockly.WorkspaceSvg.prototype.glowStack = function (id, isGlowingStack) {
  let block = null;
  if (id) {
    block = this.getBlockById(id);
    if (!block) {
      throw "Tried to glow stack on block that does not exist.";
    }
  }
  block.setGlowStack(isGlowingStack);
};

/**
 * Visually report a value associated with a block.
 * In Scratch, appears as a pop-up next to the block when a reporter block is clicked.
 * @param {?string} id ID of block to report associated value.
 * @param {?string} value String value to visually report and to use for copy.
 * @param {?boolean} error Is the thing being reported an error?
 * @param {?string} html HTML value to visually report.
 */
Blockly.WorkspaceSvg.prototype.reportValue = function (
  id,
  value,
  error = false,
  html
) {
  const block = this.getBlockById(id);
  if (!block) {
    throw "Tried to report value on block that does not exist.";
  }
  Blockly.DropDownDiv.hideWithoutAnimation();
  Blockly.DropDownDiv.clearContent();
  const contentDiv = Blockly.DropDownDiv.getContentDiv();
  const valueReportBox = goog.dom.createElement("div");
  valueReportBox.setAttribute("class", "valueReportBox");
  if (error) {
    valueReportBox.classList.add("errorReportBox");
  }
  if (html && typeof html !== "undefined") valueReportBox.innerHTML = html;
  else valueReportBox.textContent = value;
  // use to get focus and event priority
  valueReportBox.setAttribute("tabindex", "0");
  // if the user pressed Ctrl+C, prevent propagation to Blockly
  valueReportBox.onkeydown = (event) => {
    if (
      (event.altKey || event.ctrlKey || event.metaKey) &&
      event.code === "KeyC"
    ) {
      event.stopPropagation();
    }
  };

  if (value.length !== 0) {
    const copyButton = document.createElement("img");
    copyButton.setAttribute("role", "button");
    copyButton.setAttribute("tabindex", "0");
    copyButton.setAttribute("alt", "Copy to clipboard");
    copyButton.setAttribute(
      "src",
      Blockly.mainWorkspace.options.pathToMedia + "icons/copy.svg"
    );
    copyButton.classList.add("copyReporterIcon");
    copyButton.onclick = () => navigator.clipboard.writeText(value);
    valueReportBox.appendChild(copyButton);
  }
  contentDiv.appendChild(valueReportBox);
  Blockly.DropDownDiv.setColour(
    Blockly.Colours[!error ? "valueReportBackground" : "errorReportBackground"],
    Blockly.Colours[!error ? "valueReportBorder" : "errorReportBorder"]
  );
  Blockly.DropDownDiv.showPositionedByBlock(this, block);
};

/**
 * Paste the provided block onto the workspace.
 * @param {!Element} xmlBlock XML block element.
 */
Blockly.WorkspaceSvg.prototype.paste = function (xmlBlock) {
  if (!this.rendered) {
    return;
  }
  if (this.currentGesture_) {
    this.currentGesture_.cancel(); // Dragging while pasting?  No.
  }
  this.updateLastMouseXYFromClient_();
  if (xmlBlock.tagName.toLowerCase() == "comment") {
    this.pasteWorkspaceComment_(xmlBlock);
  } else {
    const pastedBlock = this.pasteBlock_(xmlBlock);
    // Start dragging the pasted block immediately.
    if (pastedBlock && pastedBlock.isMovable() && this.lastMouseClientXY_) {
      const fakeEvent = {
        clientX: this.lastMouseClientXY_.x,
        clientY: this.lastMouseClientXY_.y,
        type: "mousedown",
        target: pastedBlock.svgGroup_,
        preventDefault: function () {},
        stopPropagation: function () {},
      };
      this.startDragWithFakeEvent(fakeEvent, pastedBlock);
    }
  }
};

/**
 * Paste copied blocks together while retaining their relative positions.
 * @param {!Array.<!Element>} xmlBlocks Copied block trees.
 */
Blockly.WorkspaceSvg.prototype.pasteMultiSelection = function (xmlBlocks) {
  if (!this.rendered || !xmlBlocks.length) return;
  if (this.currentGesture_) this.currentGesture_.cancel();
  this.updateLastMouseXYFromClient_();
  const cursor = this.lastMouseXY_;
  const previousMouse = this.lastMouseXY_;
  const pasted = [];
  const alreadyGrouped = !!Blockly.Events.getGroup();
  if (!alreadyGrouped) Blockly.Events.setGroup(true);
  this.lastMouseXY_ = null;
  try {
    for (let i = 0; i < xmlBlocks.length; i++) {
      pasted.push(this.pasteBlock_(xmlBlocks[i].cloneNode(true)));
    }
    if (cursor && pasted.length) {
      const firstXY = pasted[0].getRelativeToSurfaceXY();
      const firstHW = pasted[0].getHeightWidth();
      const dx = cursor.x - firstHW.width / 2 - firstXY.x;
      const dy = cursor.y - firstHW.height / 2 - firstXY.y;
      for (let i = 0; i < pasted.length; i++) pasted[i].moveBy(dx, dy);
    }
    this.clearMultiSelection();
    for (let i = 0; i < pasted.length; i++) {
      this.setBlockSelected(pasted[i], true);
    }
  } finally {
    this.lastMouseXY_ = previousMouse;
    if (!alreadyGrouped) Blockly.Events.setGroup(false);
  }
};

/**
 * Paste the provided block onto the workspace.
 * @param {!Element} xmlBlock XML block element.
 * @returns {!Blockly.BlockSvg} The pasted block.
 */
Blockly.WorkspaceSvg.prototype.pasteBlock_ = function (xmlBlock) {
  let block;
  Blockly.Events.disable();
  try {
    Blockly.scratchBlocksUtils.changeCopiedBlockIds(xmlBlock);
    block = Blockly.Xml.domToBlock(xmlBlock, this);
    // Scratch-specific: Give shadow dom new IDs to prevent duplicating on paste
    Blockly.scratchBlocksUtils.changeObscuredShadowIds(block);
    // Move the duplicate to mouse cursor position.
    let blockX;
    let blockY;
    if (this.lastMouseXY_) {
      blockX = this.lastMouseXY_.x;
      blockY = this.lastMouseXY_.y;
      // Center the block on the cursor.
      const blockHW = block.getHeightWidth();
      blockX -= blockHW.width / 2;
      blockY -= blockHW.height / 2;
    } else {
      // Fallback: use original position from XML.
      blockX = parseInt(xmlBlock.getAttribute("x"), 10);
      blockY = parseInt(xmlBlock.getAttribute("y"), 10);
      if (isNaN(blockX) || isNaN(blockY)) {
        blockX = 0;
        blockY = 0;
      }
      if (this.RTL) {
        blockX = -blockX;
      }
    }
    let collides;
    do {
      collides = this.getAllBlocks().some(function (otherBlock) {
        if (otherBlock === block) return false;
        const otherXY = otherBlock.getRelativeToSurfaceXY();
        return (
          Math.abs(blockX - otherXY.x) <= 1 && Math.abs(blockY - otherXY.y) <= 1
        );
      });
      if (collides) {
        blockX += this.RTL ? -Blockly.SNAP_RADIUS : Blockly.SNAP_RADIUS;
        blockY += Blockly.SNAP_RADIUS * 2;
      }
    } while (collides);
    block.moveBy(blockX, blockY);
  } finally {
    Blockly.Events.enable();
  }
  if (Blockly.Events.isEnabled() && !block.isShadow()) {
    Blockly.Events.fire(new Blockly.Events.BlockCreate(block));
  }
  block.select();
  return block;
};

/**
 * Paste the provided comment onto the workspace.
 * @param {!Element} xmlComment XML workspace comment element.
 * @private
 */
Blockly.WorkspaceSvg.prototype.pasteWorkspaceComment_ = function (xmlComment) {
  let comment;
  Blockly.Events.disable();
  try {
    comment = Blockly.WorkspaceCommentSvg.fromXml(xmlComment, this);
    // Move the duplicate to original position.
    let commentX = parseInt(xmlComment.getAttribute("x"), 10);
    let commentY = parseInt(xmlComment.getAttribute("y"), 10);
    if (!isNaN(commentX) && !isNaN(commentY)) {
      if (this.RTL) {
        commentX = -commentX;
      }
      // Offset workspace comment.
      // TODO: (github.com/google/blockly/issues/1719) properly offset comment
      // such that it's not interfereing with any blocks
      commentX += 50;
      commentY += 50;
      comment.moveBy(commentX, commentY);
    }
  } finally {
    Blockly.Events.enable();
  }
  if (Blockly.Events.isEnabled()) {
    Blockly.WorkspaceComment.fireCreateEvent(comment);
  }
  comment.select();
};

/**
 * Refresh the toolbox unless there's a drag in progress.
 * @private
 */
Blockly.WorkspaceSvg.prototype.refreshToolboxSelection_ = function () {
  // Updating the toolbox can be expensive. Don't do it when when it is
  // disabled.
  if (this.toolbox_) {
    if (
      this.toolbox_.flyout_ &&
      !this.currentGesture_ &&
      this.toolboxRefreshEnabled_
    ) {
      this.toolbox_.refreshSelection();
    }
  } else {
    const thisTarget = this.targetWorkspace;
    if (
      thisTarget &&
      thisTarget.toolbox_ &&
      thisTarget.toolbox_.flyout_ &&
      !thisTarget.currentGesture_ &&
      thisTarget.toolboxRefreshEnabled_
    ) {
      thisTarget.toolbox_.refreshSelection();
    }
  }
};

/**
 * Rename a variable by updating its name in the variable map.  Update the
 *     flyout to show the renamed variable immediately.
 * @param {string} id ID of the variable to rename.
 * @param {string} newName New variable name.
 * @package
 */
Blockly.WorkspaceSvg.prototype.renameVariableById = function (id, newName) {
  Blockly.WorkspaceSvg.superClass_.renameVariableById.call(this, id, newName);
  this.refreshToolboxSelection_();
};

/**
 * Delete a variable by the passed in ID.   Update the flyout to show
 *     immediately that the variable is deleted.
 * @param {string} id ID of variable to delete.
 * @package
 */
Blockly.WorkspaceSvg.prototype.deleteVariableById = function (id) {
  Blockly.WorkspaceSvg.superClass_.deleteVariableById.call(this, id);
  this.refreshToolboxSelection_();
};

/**
 * Replace all uses of one variable with another existing variable.
 * @param {string} oldId ID of the variable to replace.
 * @param {string} newId ID of the variable to replace with.
 * @package
 */
Blockly.WorkspaceSvg.prototype.replaceVariableById = function (oldId, newId) {
  Blockly.WorkspaceSvg.superClass_.replaceVariableById.call(this, oldId, newId);
  this.refreshToolboxSelection_();
};

/**
 * Create a new variable with the given name.  Update the flyout to show the new
 *     variable immediately.
 * @param {string} name The new variable's name.
 * @param {string=} opt_type The type of the variable like 'int' or 'string'.
 *     Does not need to be unique. Field_variable can filter variables based on
 *     their type. This will default to '' which is a specific type.
 * @param {string=} opt_id The unique ID of the variable. This will default to
 *     a UUID.
 * @param {boolean=} opt_isLocal Whether the variable is locally scoped.
 * @param {boolean=} opt_isCloud Whether the variable is a cloud variable.
 * @param {string=} opt_valueType The declared value type of a scalar variable.
 * @param {string=} opt_colour The display colour for blocks using the variable.
 * @return {?Blockly.VariableModel} The newly created variable.
 * @package
 */
Blockly.WorkspaceSvg.prototype.createVariable = function (
  name,
  opt_type,
  opt_id,
  opt_isLocal,
  opt_isCloud,
  opt_valueType,
  opt_colour
) {
  const variableInMap = this.getVariable(name, opt_type) != null;
  const newVar = Blockly.WorkspaceSvg.superClass_.createVariable.call(
    this,
    name,
    opt_type,
    opt_id,
    opt_isLocal,
    opt_isCloud,
    opt_valueType,
    opt_colour
  );
  // For performance reasons, only refresh the the toolbox for new variables.
  // Variables that already exist should already be there.
  if (!variableInMap && opt_type != Blockly.BROADCAST_MESSAGE_VARIABLE_TYPE) {
    this.refreshToolboxSelection_();
  }
  return newVar;
};

/**
 * Update cached areas for this workspace.
 */
Blockly.WorkspaceSvg.prototype.recordCachedAreas = function () {
  this.recordBlocksArea_();
  this.recordDeleteAreas_();
};

/**
 * Make a list of all the delete areas for this workspace.
 * @private
 */
Blockly.WorkspaceSvg.prototype.recordDeleteAreas_ = function () {
  if (this.trashcan) {
    this.deleteAreaTrash_ = this.trashcan.getClientRect();
  } else {
    this.deleteAreaTrash_ = null;
  }
  if (this.flyout_) {
    this.deleteAreaToolbox_ = this.flyout_.getClientRect();
  } else if (this.toolbox_) {
    this.deleteAreaToolbox_ = this.toolbox_.getClientRect();
  } else {
    this.deleteAreaToolbox_ = null;
  }
};

/**
 * Record where all of blocks GUI is on the screen
 * @private
 */
Blockly.WorkspaceSvg.prototype.recordBlocksArea_ = function () {
  const parentSvg = this.getParentSvg();
  if (parentSvg) {
    const bounds = parentSvg.getBoundingClientRect();
    this.blocksArea_ = new goog.math.Rect(
      bounds.left,
      bounds.top,
      bounds.width,
      bounds.height
    );
  } else {
    this.blocksArea_ = null;
  }
};

/**
 * Is the mouse event over a delete area (toolbox or non-closing flyout)?
 * @param {!Event} e Mouse move event.
 * @return {?number} Null if not over a delete area, or an enum representing
 *     which delete area the event is over.
 */
Blockly.WorkspaceSvg.prototype.isDeleteArea = function (e) {
  const xy = new goog.math.Coordinate(e.clientX, e.clientY);
  if (this.deleteAreaTrash_ && this.deleteAreaTrash_.contains(xy)) {
    return Blockly.DELETE_AREA_TRASH;
  }
  if (this.deleteAreaToolbox_ && this.deleteAreaToolbox_.contains(xy)) {
    return Blockly.DELETE_AREA_TOOLBOX;
  }
  return Blockly.DELETE_AREA_NONE;
};

/**
 * Is the mouse event inside the blocks UI?
 * @param {!Event} e Mouse move event.
 * @return {boolean} True if event is within the bounds of the blocks UI or delete area
 */
Blockly.WorkspaceSvg.prototype.isInsideBlocksArea = function (e) {
  const xy = new goog.math.Coordinate(e.clientX, e.clientY);
  if (
    this.isDeleteArea(e) ||
    (this.blocksArea_ && this.blocksArea_.contains(xy))
  ) {
    return true;
  }
  return false;
};

/**
 * Handle a mouse-down on SVG drawing surface.
 * @param {!Event} e Mouse down event.
 * @private
 */
Blockly.WorkspaceSvg.prototype.onMouseDown_ = function (e) {
  const gesture = this.getGesture(e);
  if (gesture) {
    gesture.handleWsStart(e, this);
  }

  const point = Blockly.utils.mouseToSvg(
    e,
    this.getParentSvg(),
    this.getInverseScreenCTM()
  );
  const canvasTranslation = Blockly.utils.getRelativeXY(this.svgBlockCanvas_);
  this.lastMouseXY_ = new goog.math.Coordinate(
    (point.x - canvasTranslation.x) / this.scale,
    (point.y - canvasTranslation.y) / this.scale
  );
  this.lastMouseClientXY_ = new goog.math.Coordinate(e.clientX, e.clientY);
};

/**
 * Return a copy of the selected top-level block stacks.
 * @return {!Array.<!Blockly.BlockSvg>} Selected block stacks.
 */
Blockly.WorkspaceSvg.prototype.getSelectedBlocks = function () {
  const selected = this.selectedBlocks_.slice();
  for (let i = 0; i < this.selectedIndividualBlocks_.length; i++) {
    const block = this.selectedIndividualBlocks_[i];
    const parent = block.getParent();
    if (
      this.selectedBlocks_.indexOf(block.getRootBlock()) === -1 &&
      (!parent || this.selectedIndividualBlocks_.indexOf(parent) === -1)
    ) {
      selected.push(block);
    }
  }
  return selected;
};

/**
 * Test whether a block or its stack is part of the multi-selection.
 * @param {!Blockly.BlockSvg} block Block to test.
 * @return {boolean} Whether the block is selected.
 */
Blockly.WorkspaceSvg.prototype.isBlockSelected = function (block) {
  if (typeof block.getRootBlock !== "function") return false;
  if (this.selectedIndividualBlocks_.indexOf(block) !== -1) return true;
  const root = block.getRootBlock();
  return root && this.selectedBlocks_.indexOf(root) !== -1;
};

/** Test whether one exact block is individually selected. */
Blockly.WorkspaceSvg.prototype.isIndividualBlockSelected = function (block) {
  return this.selectedIndividualBlocks_.indexOf(block) !== -1;
};

/** Test whether a block belongs to a whole-script selection. */
Blockly.WorkspaceSvg.prototype.isStackSelected = function (block) {
  return this.selectedBlocks_.indexOf(block.getRootBlock()) !== -1;
};

/** Test whether a script contains any individually selected block. */
Blockly.WorkspaceSvg.prototype.hasIndividualSelectionInStack = function (
  block
) {
  const root = block.getRootBlock();
  for (let i = 0; i < this.selectedIndividualBlocks_.length; i++) {
    if (this.selectedIndividualBlocks_[i].getRootBlock() === root) return true;
  }
  return false;
};

/** Remove individually selected blocks belonging to one script. @private */
Blockly.WorkspaceSvg.prototype.removeIndividualSelectionInStack_ = function (
  root
) {
  let changed = false;
  for (let i = this.selectedIndividualBlocks_.length - 1; i >= 0; i--) {
    if (this.selectedIndividualBlocks_[i].getRootBlock() === root) {
      this.selectedIndividualBlocks_.splice(i, 1);
      changed = true;
    }
  }
  if (changed) this.updateIndividualSelectionOutlines_();
};

/**
 * Create an outline group whose child paths are combined into a silhouette.
 * @param {!SVGElement} rootSvg Root block SVG that owns the outline.
 * @return {!SVGElement} Outline group.
 * @private
 */
Blockly.WorkspaceSvg.prototype.createMultiSelectionOutline_ = function (
  rootSvg
) {
  const outline = Blockly.utils.createSvgElement(
    "g",
    { class: "blocklyMultiSelectionOutline" },
    null
  );
  rootSvg.insertBefore(outline, rootSvg.firstChild);
  return outline;
};

/**
 * Test whether a block and each of its logical ancestors are visible.
 * Connected block SVG roots are workspace siblings, so checking only the
 * block itself misses descendants hidden by a collapsed input or group.
 * @param {!Blockly.BlockSvg} block Block to test.
 * @return {boolean} Whether the block is visible.
 * @private
 */
Blockly.WorkspaceSvg.prototype.isBlockVisibleForSelection_ = function (block) {
  for (let current = block; current; current = current.getParent()) {
    const root = current.getSvgRoot();
    if (
      !root ||
      root.style.display === "none" ||
      Blockly.utils.hasClass(root, "blocklyCulled") ||
      root.getAttribute("display") === "none"
    ) {
      return false;
    }
  }
  return true;
};

/** Add one block shape to a combined selection silhouette. @private */
Blockly.WorkspaceSvg.prototype.appendBlockToSelectionOutline_ = function (
  paths,
  block,
  rootXY
) {
  if (!this.isBlockVisibleForSelection_(block)) return;
  const xy = block.getRelativeToSurfaceXY();
  const wrapper = Blockly.utils.createSvgElement(
    "g",
    {
      transform:
        "translate(" + (xy.x - rootXY.x) + "," + (xy.y - rootXY.y) + ")",
    },
    paths
  );
  const shape = block.svgPath_.cloneNode(false);
  wrapper.appendChild(shape);
  shape.setAttribute("class", "blocklyMultiSelectionOutlinePath");
  shape.removeAttribute("fill");
  shape.removeAttribute("fill-opacity");
  shape.removeAttribute("filter");
  shape.removeAttribute("stroke");
};

/** Rebuild combined outlines for all individually selected blocks. @private */
Blockly.WorkspaceSvg.prototype.updateIndividualSelectionOutlines_ =
  function () {
    for (let i = 0; i < this.individualSelectionOutlines_.length; i++) {
      this.individualSelectionOutlines_[i].remove();
    }
    this.individualSelectionOutlines_.length = 0;

    // A connected stack is disposed from the root down. During that process a
    // child can still belong to this workspace after its root has been detached.
    // Remove those transient selections before asking the root for its position.
    for (let i = this.selectedIndividualBlocks_.length - 1; i >= 0; i--) {
      const block = this.selectedIndividualBlocks_[i];
      const root = block.workspace === this ? block.getRootBlock() : null;
      if (!root || root.workspace !== this) {
        this.selectedIndividualBlocks_.splice(i, 1);
      }
    }

    const roots = [];
    const outlines = [];
    for (let i = 0; i < this.selectedIndividualBlocks_.length; i++) {
      const block = this.selectedIndividualBlocks_[i];
      if (!block.workspace || block.workspace !== this || !block.svgPath_) {
        continue;
      }
      const root = block.getRootBlock();
      let rootIndex = roots.indexOf(root);
      if (rootIndex === -1) {
        const rootSvg = root.getSvgRoot();
        if (!rootSvg) continue;
        const outline = this.createMultiSelectionOutline_(rootSvg);
        roots.push(root);
        outlines.push(outline);
        this.individualSelectionOutlines_.push(outline);
        rootIndex = outlines.length - 1;
      }
      this.appendBlockToSelectionOutline_(
        outlines[rootIndex],
        block,
        root.getRelativeToSurfaceXY()
      );
    }
  };

/** Return the highest connected, individually selected ancestor of a block. */
Blockly.WorkspaceSvg.prototype.getSelectedDragBlock = function (block) {
  if (this.selectedIndividualBlocks_.indexOf(block) === -1) {
    return block.getRootBlock();
  }
  let parent = block.getParent();
  while (parent && this.selectedIndividualBlocks_.indexOf(parent) !== -1) {
    block = parent;
    parent = block.getParent();
  }
  return block;
};

/** Select or deselect one exact block without including its stack. */
Blockly.WorkspaceSvg.prototype.toggleIndividualBlockSelection = function (
  block
) {
  if (
    !block ||
    block.workspace !== this ||
    block.isInFlyout ||
    block.isShadow()
  ) {
    return;
  }
  const root = block.getRootBlock();
  if (this.selectedBlocks_.indexOf(root) !== -1) {
    this.setBlockSelected(root, false);
    this.removeIndividualSelectionInStack_(root);
  }
  const index = this.selectedIndividualBlocks_.indexOf(block);
  if (index === -1) {
    if (Blockly.selected) Blockly.selected.unselect();
    this.selectedIndividualBlocks_.push(block);
  } else {
    this.selectedIndividualBlocks_.splice(index, 1);
  }
  this.updateIndividualSelectionOutlines_();
};

/** Detach individually selected blocks and heal statement stacks left behind. */
Blockly.WorkspaceSvg.prototype.prepareMultiSelectionForDrag = function () {
  const selected = this.selectedIndividualBlocks_;
  if (!selected.length) return;
  const gaps = [];
  for (let i = 0; i < selected.length; i++) {
    const firstBlock = selected[i];
    const previousBlock = firstBlock.getPreviousBlock();
    if (
      !firstBlock.previousConnection ||
      !previousBlock ||
      previousBlock.isShadow() ||
      selected.indexOf(previousBlock) !== -1
    ) {
      continue;
    }
    let lastBlock = firstBlock;
    let nextBlock = lastBlock.getNextBlock();
    while (nextBlock && selected.indexOf(nextBlock) !== -1) {
      lastBlock = nextBlock;
      nextBlock = lastBlock.getNextBlock();
    }
    if (nextBlock && !nextBlock.isShadow()) {
      gaps.push({
        before: firstBlock.previousConnection.targetConnection,
        after: lastBlock.nextConnection.targetConnection,
      });
    }
  }
  for (let i = 0; i < selected.length; i++) {
    const connections = selected[i].getConnections_();
    for (let j = 0; j < connections.length; j++) {
      const connection = connections[j];
      const otherBlock = connection.targetBlock();
      if (
        otherBlock &&
        !otherBlock.isShadow() &&
        connection.type !== Blockly.INPUT_VALUE &&
        selected.indexOf(otherBlock) === -1
      ) {
        connection.disconnect();
      }
    }
  }
  for (let i = 0; i < gaps.length; i++) {
    if (!gaps[i].before.isConnected() && !gaps[i].after.isConnected()) {
      gaps[i].before.connect(gaps[i].after);
    }
  }
  this.updateIndividualSelectionOutlines_();
};

/**
 * Apply or remove the multi-selection appearance from an entire stack.
 * @param {!Blockly.BlockSvg} root Top-level block.
 * @param {boolean} selected Whether to show the selection.
 * @private
 */
Blockly.WorkspaceSvg.prototype.setStackSelectionStyle_ = function (
  root,
  selected
) {
  if (root.multiSelectionOutline_) {
    root.multiSelectionOutline_.remove();
    root.multiSelectionOutline_ = null;
  }
  if (!selected || !root.workspace || root.workspace !== this) return;

  const rootSvg = root.getSvgRoot();
  if (!rootSvg) return;
  const outline = this.createMultiSelectionOutline_(rootSvg);
  root.multiSelectionOutline_ = outline;

  const rootXY = root.getRelativeToSurfaceXY();
  const descendants = root.getDescendants(false);
  for (let i = 0; i < descendants.length; i++) {
    const block = descendants[i];
    if (block.isShadow() || !block.svgPath_) continue;
    this.appendBlockToSelectionOutline_(outline, block, rootXY);
  }
};

/**
 * Select or deselect a top-level block stack.
 * @param {!Blockly.BlockSvg} block A block in the stack.
 * @param {boolean} selected Whether the stack should be selected.
 */
Blockly.WorkspaceSvg.prototype.setBlockSelected = function (block, selected) {
  if (!block || block.workspace !== this || block.isInFlyout) return;
  const individualIndex = this.selectedIndividualBlocks_.indexOf(block);
  if (!selected && individualIndex !== -1) {
    this.selectedIndividualBlocks_.splice(individualIndex, 1);
    this.updateIndividualSelectionOutlines_();
    return;
  }
  const root = block.getRootBlock();
  const index = this.selectedBlocks_.indexOf(root);
  if (selected && index === -1) {
    if (Blockly.selected) Blockly.selected.unselect();
    this.removeIndividualSelectionInStack_(root);
    this.selectedBlocks_.push(root);
    this.setStackSelectionStyle_(root, true);
  } else if (!selected && index !== -1) {
    this.selectedBlocks_.splice(index, 1);
    this.setStackSelectionStyle_(root, false);
  }
};

/**
 * Toggle a top-level block stack in the multi-selection.
 * @param {!Blockly.BlockSvg} block A block in the stack.
 */
Blockly.WorkspaceSvg.prototype.toggleBlockSelection = function (block) {
  this.setBlockSelected(block, !this.isStackSelected(block));
};

/** Clear all selected block stacks and remove their appearance. */
Blockly.WorkspaceSvg.prototype.clearMultiSelection = function () {
  if (
    Blockly.selected &&
    Blockly.selected.workspace === this &&
    this.isBlockSelected(Blockly.selected)
  ) {
    Blockly.selected.unselect();
  }
  for (let i = 0; i < this.selectedBlocks_.length; i++) {
    const block = this.selectedBlocks_[i];
    if (block.workspace === this) this.setStackSelectionStyle_(block, false);
  }
  this.selectedBlocks_.length = 0;
  for (let i = 0; i < this.individualSelectionOutlines_.length; i++) {
    this.individualSelectionOutlines_[i].remove();
  }
  this.individualSelectionOutlines_.length = 0;
  this.selectedIndividualBlocks_.length = 0;
  if (this.selectionRect_) {
    this.selectionRect_.remove();
    this.selectionRect_ = null;
  }
};

/** Clear selected stacks after an action when that behavior is enabled. */
Blockly.WorkspaceSvg.prototype.clearMultiSelectionAfterAction = function () {
  if (this.options.deselectMultiSelectionAfterAction) {
    this.clearMultiSelection();
  }
};

/** Reconcile selected stacks after blocks have connected or disconnected. */
Blockly.WorkspaceSvg.prototype.refreshMultiSelection = function () {
  const oldSelection = this.selectedBlocks_.slice();
  this.selectedBlocks_.length = 0;
  for (let i = 0; i < oldSelection.length; i++) {
    const block = oldSelection[i];
    if (!block.workspace) continue;
    this.setStackSelectionStyle_(block, false);
    const root = block.getRootBlock();
    if (this.selectedBlocks_.indexOf(root) === -1) {
      this.selectedBlocks_.push(root);
      this.setStackSelectionStyle_(root, true);
    }
  }
};

/**
 * Clear selection when clicking outside this workspace.
 * @param {!Event} e Mouse event.
 * @private
 */
Blockly.WorkspaceSvg.prototype.clearSelectionFromDocument_ = function (e) {
  const widgetDiv = Blockly.WidgetDiv.DIV;
  if (
    (this.selectedBlocks_.length || this.selectedIndividualBlocks_.length) &&
    this.isVisible() &&
    (!widgetDiv || !widgetDiv.contains(/** @type {!Node} */ (e.target))) &&
    !this.getParentSvg().contains(/** @type {!Node} */ (e.target))
  ) {
    this.clearMultiSelection();
  }
};

/**
 * Begin drawing a selection rectangle.
 * @param {!goog.math.Coordinate} start Workspace coordinate.
 * @param {boolean=} opt_individual Select exact blocks rather than scripts.
 */
Blockly.WorkspaceSvg.prototype.startSelectionBox = function (
  start,
  opt_individual
) {
  this.clearMultiSelection();
  this.selectingIndividualBlocks_ = !!opt_individual;
  if (Blockly.selected) Blockly.selected.unselect();
  this.selectionRect_ = Blockly.utils.createSvgElement(
    "rect",
    {
      class: "blocklySelectionBox",
      x: start.x,
      y: start.y,
      width: 0,
      height: 0,
    },
    this.svgBlockCanvas_
  );
};

/**
 * Update the selection rectangle.
 * @param {!goog.math.Coordinate} start Start coordinate.
 * @param {!goog.math.Coordinate} end Current coordinate.
 */
Blockly.WorkspaceSvg.prototype.updateSelectionBox = function (start, end) {
  if (!this.selectionRect_) return;
  this.selectionRect_.setAttribute("x", Math.min(start.x, end.x));
  this.selectionRect_.setAttribute("y", Math.min(start.y, end.y));
  this.selectionRect_.setAttribute("width", Math.abs(end.x - start.x));
  this.selectionRect_.setAttribute("height", Math.abs(end.y - start.y));
  this.updateBlocksInSelectionBox_(start, end);
};

/**
 * Test a selection rectangle against the visible fill of one block.
 * @param {!Blockly.BlockSvg} block Block to test.
 * @param {number} left Rectangle left.
 * @param {number} top Rectangle top.
 * @param {number} right Rectangle right.
 * @param {number} bottom Rectangle bottom.
 * @return {boolean} Whether visible block geometry is touched.
 * @private
 */
Blockly.WorkspaceSvg.prototype.selectionBoxTouchesBlock_ = function (
  block,
  left,
  top,
  right,
  bottom
) {
  const xy = block.getRelativeToSurfaceXY();
  const blockLeft = block.RTL ? xy.x - block.width : xy.x;
  const blockRight = block.RTL ? xy.x : xy.x + block.width;
  const overlapLeft = Math.max(left, blockLeft);
  const overlapTop = Math.max(top, xy.y);
  const overlapRight = Math.min(right, blockRight);
  const overlapBottom = Math.min(bottom, xy.y + block.height);
  if (overlapLeft > overlapRight || overlapTop > overlapBottom) return false;

  const path = block.svgPath_;
  if (!path || typeof path.isPointInFill !== "function") return true;
  const point =
    this.selectionTestPoint_ ||
    (this.selectionTestPoint_ = this.getParentSvg().createSVGPoint());
  const testPoint = function (x, y) {
    point.x = block.RTL ? -(x - xy.x) : x - xy.x;
    point.y = y - xy.y;
    return path.isPointInFill(point);
  };
  const step = 4;
  for (let y = overlapTop; y <= overlapBottom; y += step) {
    for (let x = overlapLeft; x <= overlapRight; x += step) {
      if (testPoint(x, y)) return true;
    }
    if (testPoint(overlapRight, y)) return true;
  }
  for (let x = overlapLeft; x <= overlapRight; x += step) {
    if (testPoint(x, overlapBottom)) return true;
  }
  return testPoint(
    (overlapLeft + overlapRight) / 2,
    (overlapTop + overlapBottom) / 2
  );
};

/**
 * Test whether one visible block is fully enclosed by a selection rectangle.
 * @param {!Blockly.BlockSvg} block Block to test.
 * @param {number} left Rectangle left.
 * @param {number} top Rectangle top.
 * @param {number} right Rectangle right.
 * @param {number} bottom Rectangle bottom.
 * @return {boolean} Whether the block is enclosed.
 * @private
 */
Blockly.WorkspaceSvg.prototype.selectionBoxContainsBlock_ = function (
  block,
  left,
  top,
  right,
  bottom
) {
  const xy = block.getRelativeToSurfaceXY();
  const blockLeft = block.RTL ? xy.x - block.width : xy.x;
  const blockRight = block.RTL ? xy.x : xy.x + block.width;
  return (
    left <= blockLeft &&
    top <= xy.y &&
    right >= blockRight &&
    bottom >= xy.y + block.height
  );
};

/**
 * Synchronize the selection highlight with the stacks touched by a rectangle.
 * @param {!goog.math.Coordinate} start Start coordinate.
 * @param {!goog.math.Coordinate} end End coordinate.
 * @private
 */
Blockly.WorkspaceSvg.prototype.updateBlocksInSelectionBox_ = function (
  start,
  end
) {
  const left = Math.min(start.x, end.x);
  const top = Math.min(start.y, end.y);
  const right = Math.max(start.x, end.x);
  const bottom = Math.max(start.y, end.y);
  const blocks = this.selectingIndividualBlocks_
    ? this.getAllBlocks()
    : this.getTopBlocks(false);
  const inwardSelection = !!this.options.inwardSelection;
  const touchedBlocks = [];
  for (let i = 0; i < blocks.length; i++) {
    const descendants = this.selectingIndividualBlocks_
      ? [blocks[i]]
      : blocks[i].getDescendants(false);
    let matches = inwardSelection;
    let hasVisibleBlock = false;
    for (let j = 0; j < descendants.length; j++) {
      const block = descendants[j];
      if (block.isShadow() || !this.isBlockVisibleForSelection_(block)) {
        continue;
      }
      hasVisibleBlock = true;
      if (inwardSelection) {
        if (!this.selectionBoxContainsBlock_(block, left, top, right, bottom)) {
          matches = false;
          break;
        }
      } else if (
        this.selectionBoxTouchesBlock_(block, left, top, right, bottom)
      ) {
        matches = true;
        break;
      }
    }
    if (matches && hasVisibleBlock) touchedBlocks.push(blocks[i]);
  }
  if (this.selectingIndividualBlocks_) {
    const selectedBlocks = this.selectedIndividualBlocks_.slice();
    for (let i = 0; i < selectedBlocks.length; i++) {
      if (touchedBlocks.indexOf(selectedBlocks[i]) === -1) {
        this.selectedIndividualBlocks_.splice(
          this.selectedIndividualBlocks_.indexOf(selectedBlocks[i]),
          1
        );
      }
    }
    for (let i = 0; i < touchedBlocks.length; i++) {
      if (this.selectedIndividualBlocks_.indexOf(touchedBlocks[i]) === -1) {
        this.selectedIndividualBlocks_.push(touchedBlocks[i]);
      }
    }
    this.updateIndividualSelectionOutlines_();
    return;
  }
  const selectedBlocks = this.selectedBlocks_.slice();
  for (let i = 0; i < selectedBlocks.length; i++) {
    if (touchedBlocks.indexOf(selectedBlocks[i]) === -1) {
      this.setBlockSelected(selectedBlocks[i], false);
    }
  }
  for (let i = 0; i < touchedBlocks.length; i++) {
    this.setBlockSelected(touchedBlocks[i], true);
  }
};

/**
 * Finish the selection rectangle and retain its current highlighted stacks.
 * @param {!goog.math.Coordinate} start Start coordinate.
 * @param {!goog.math.Coordinate} end End coordinate.
 */
Blockly.WorkspaceSvg.prototype.finishSelectionBox = function (start, end) {
  this.updateBlocksInSelectionBox_(start, end);
  if (this.selectionRect_) this.selectionRect_.remove();
  this.selectionRect_ = null;
};

/**
 * Track mouse position for paste-at-cursor.
 * @param {!Event} e Mouse move event.
 * @private
 */
Blockly.WorkspaceSvg.prototype.onMouseMoveTrack_ = function (e) {
  const point = Blockly.utils.mouseToSvg(
    e,
    this.getParentSvg(),
    this.getInverseScreenCTM()
  );
  const canvasTranslation = Blockly.utils.getRelativeXY(this.svgBlockCanvas_);
  this.lastMouseXY_ = new goog.math.Coordinate(
    (point.x - canvasTranslation.x) / this.scale,
    (point.y - canvasTranslation.y) / this.scale
  );
  this.lastMouseClientXY_ = new goog.math.Coordinate(e.clientX, e.clientY);
};

/**
 * Track mouse position globally for paste-at-cursor.
 * @param {!Event} e Mouse move event.
 * @private
 */
Blockly.WorkspaceSvg.prototype.onMouseMoveTrackDoc_ = function (e) {
  this.lastMouseClientXY_ = new goog.math.Coordinate(e.clientX, e.clientY);
};

/**
 * Recompute lastMouseXY_ (workspace coörds) from lastMouseClientXY_ (client coörds).
 * @private
 */
Blockly.WorkspaceSvg.prototype.updateLastMouseXYFromClient_ = function () {
  if (!this.lastMouseClientXY_) {
    return;
  }
  const fakeEvent = {
    clientX: this.lastMouseClientXY_.x,
    clientY: this.lastMouseClientXY_.y,
  };
  const point = Blockly.utils.mouseToSvg(
    fakeEvent,
    this.getParentSvg(),
    this.getInverseScreenCTM()
  );
  const canvasTranslation = Blockly.utils.getRelativeXY(this.svgBlockCanvas_);
  this.lastMouseXY_ = new goog.math.Coordinate(
    (point.x - canvasTranslation.x) / this.scale,
    (point.y - canvasTranslation.y) / this.scale
  );
};

/**
 * Start tracking a drag of an object on this workspace.
 * @param {!Event} e Mouse down event.
 * @param {!goog.math.Coordinate} xy Starting location of object.
 */
Blockly.WorkspaceSvg.prototype.startDrag = function (e, xy) {
  // Record the starting offset between the bubble's location and the mouse.
  const point = Blockly.utils.mouseToSvg(
    e,
    this.getParentSvg(),
    this.getInverseScreenCTM()
  );
  // Fix scale of mouse event.
  point.x /= this.scale;
  point.y /= this.scale;
  this.dragDeltaXY_ = goog.math.Coordinate.difference(xy, point);
};

/**
 * Track a drag of an object on this workspace.
 * @param {!Event} e Mouse move event.
 * @return {!goog.math.Coordinate} New location of object.
 */
Blockly.WorkspaceSvg.prototype.moveDrag = function (e) {
  const point = Blockly.utils.mouseToSvg(
    e,
    this.getParentSvg(),
    this.getInverseScreenCTM()
  );
  // Fix scale of mouse event.
  point.x /= this.scale;
  point.y /= this.scale;
  return goog.math.Coordinate.sum(this.dragDeltaXY_, point);
};

/**
 * Is the user currently dragging a block or scrolling the flyout/workspace?
 * @return {boolean} True if currently dragging or scrolling.
 */
Blockly.WorkspaceSvg.prototype.isDragging = function () {
  return this.currentGesture_ && this.currentGesture_.isDragging();
};

/**
 * Is this workspace draggable and scrollable?
 * @return {boolean} True if this workspace may be dragged.
 */
Blockly.WorkspaceSvg.prototype.isDraggable = function () {
  return !!this.scrollbar;
};

/**
 * Handle a mouse-wheel on SVG drawing surface.
 * @param {!Event} e Mouse wheel event.
 * @private
 */
Blockly.WorkspaceSvg.prototype.onMouseWheel_ = function (e) {
  // TODO: Remove gesture cancellation and compensate for coordinate skew during
  // zoom.
  const isDraggingBlock =
    this.currentGesture_ && this.currentGesture_.isDraggingBlock();
  if (isDraggingBlock && !this.isInsideBlocksArea(e)) {
    e.preventDefault();
    return;
  }
  if (this.currentGesture_ && (e.ctrlKey || !isDraggingBlock)) {
    this.currentGesture_.cancel();
  }

  // Multiplier variable, so that non-pixel-deltaModes are supported.
  // See LLK/scratch-blocks#1190.
  const multiplier = e.deltaMode === 0x1 ? Blockly.LINE_SCROLL_MULTIPLIER : 1;

  if (e.ctrlKey) {
    // The vertical scroll distance that corresponds to a click of a zoom button.
    const PIXELS_PER_ZOOM_STEP = 50;
    const delta = (-e.deltaY / PIXELS_PER_ZOOM_STEP) * multiplier;
    const position = Blockly.utils.mouseToSvg(
      e,
      this.getParentSvg(),
      this.getInverseScreenCTM()
    );
    this.zoom(position.x, position.y, delta);
  } else {
    // This is a regular mouse wheel event - scroll the workspace
    // First hide the WidgetDiv without animation
    // (mouse scroll makes field out of place with div)
    Blockly.WidgetDiv.hide(true);
    Blockly.DropDownDiv.hideWithoutAnimation();

    const oldScrollX = this.scrollX;
    const oldScrollY = this.scrollY;
    let x = oldScrollX - e.deltaX * multiplier;
    let y = oldScrollY - e.deltaY * multiplier;

    if (e.shiftKey && e.deltaX === 0) {
      // Scroll horizontally (based on vertical scroll delta)
      // This is needed as for some browser/system combinations which do not
      // set deltaX. See #1662.
      x = this.scrollX - e.deltaY * multiplier;
      y = this.scrollY; // Don't scroll vertically
    }

    if (isDraggingBlock) {
      const metrics = this.currentGesture_.getBlockDragScrollMetrics();
      this.scrollDuringBlockDrag_(x, y, metrics);
      this.currentGesture_.handleWorkspaceScroll(
        e,
        this.scrollX - oldScrollX,
        this.scrollY - oldScrollY
      );
    } else {
      this.startDragMetrics = this.getMetrics();
      this.scroll(x, y);
    }
  }
  e.preventDefault();
};

/**
 * Scroll while a block is held without letting that block expand the bounds.
 * Scrollbars are refreshed when the drag ends and workspace resizing resumes.
 * @param {number} x Target horizontal translation in pixels.
 * @param {number} y Target vertical translation in pixels.
 * @param {!Object} metrics Metrics captured when the block drag started.
 * @private
 */
Blockly.WorkspaceSvg.prototype.scrollDuringBlockDrag_ = function (
  x,
  y,
  metrics
) {
  if (
    !metrics ||
    !Number.isFinite(x) ||
    !Number.isFinite(y) ||
    !Number.isFinite(metrics.contentLeft) ||
    !Number.isFinite(metrics.contentTop) ||
    !Number.isFinite(metrics.contentWidth) ||
    !Number.isFinite(metrics.contentHeight) ||
    !Number.isFinite(metrics.viewWidth) ||
    !Number.isFinite(metrics.viewHeight) ||
    !Number.isFinite(metrics.absoluteLeft) ||
    !Number.isFinite(metrics.absoluteTop)
  ) {
    return;
  }

  x = Math.min(x, -metrics.contentLeft);
  y = Math.min(y, -metrics.contentTop);
  x = Math.max(
    x,
    metrics.viewWidth - metrics.contentLeft - metrics.contentWidth
  );
  y = Math.max(
    y,
    metrics.viewHeight - metrics.contentTop - metrics.contentHeight
  );

  this.scrollX = x;
  this.scrollY = y;
  x += metrics.absoluteLeft;
  y += metrics.absoluteTop;
  this.translate(x, y);
  if (this.grid_) {
    this.grid_.moveTo(x, y);
  }
};

/**
 * Calculate the bounding box for the blocks on the workspace.
 * Coordinate system: workspace coordinates.
 *
 * @return {Object} Contains the position and size of the bounding box
 *   containing the blocks on the workspace.
 */
Blockly.WorkspaceSvg.prototype.getBlocksBoundingBox = function () {
  const topBlocks = this.getTopBlocks(false);
  const topComments = this.getTopComments(false);
  const topElements = topBlocks.concat(topComments);
  const groups = this.getGroups();
  // There are no blocks, comments, or groups, return empty rectangle.
  if (!topElements.length && !groups.length) {
    return { x: 0, y: 0, width: 0, height: 0 };
  }

  let boundary;
  if (topElements.length) {
    // Initialize boundary using the first block.
    boundary = topElements[0].getBoundingRectangle();

    // Start at 1 since the 0th block was used for initialization
    for (let i = 1; i < topElements.length; i++) {
      const blockBoundary = topElements[i].getBoundingRectangle();
      if (blockBoundary.topLeft.x < boundary.topLeft.x) {
        boundary.topLeft.x = blockBoundary.topLeft.x;
      }
      if (blockBoundary.bottomRight.x > boundary.bottomRight.x) {
        boundary.bottomRight.x = blockBoundary.bottomRight.x;
      }
      if (blockBoundary.topLeft.y < boundary.topLeft.y) {
        boundary.topLeft.y = blockBoundary.topLeft.y;
      }
      if (blockBoundary.bottomRight.y > boundary.bottomRight.y) {
        boundary.bottomRight.y = blockBoundary.bottomRight.y;
      }
    }
  } else {
    // Initialize boundary using the first group.
    const g = groups[0];
    boundary = {
      topLeft: { x: g.x, y: g.y },
      bottomRight: { x: g.x + g.width, y: g.y + g.height },
    };
  }

  // Expand to include groups.
  for (let i = 0; i < groups.length; i++) {
    const group = groups[i];
    const left = group.x;
    const top = group.y;
    const right = left + group.width;
    const bottom = top + group.height;
    if (left < boundary.topLeft.x) boundary.topLeft.x = left;
    if (top < boundary.topLeft.y) boundary.topLeft.y = top;
    if (right > boundary.bottomRight.x) boundary.bottomRight.x = right;
    if (bottom > boundary.bottomRight.y) boundary.bottomRight.y = bottom;
  }

  return {
    x: boundary.topLeft.x,
    y: boundary.topLeft.y,
    width: boundary.bottomRight.x - boundary.topLeft.x,
    height: boundary.bottomRight.y - boundary.topLeft.y,
  };
};

/**
 * Clean up the workspace by ordering all the blocks in a column.
 * Enhanced version that groups blocks into columns based on their x position
 * and handles comments and unused variables.
 * @param {Blockly.Block=} opt_blockToMakeSpaceFor Optional block to make extra space around.
 */
Blockly.WorkspaceSvg.prototype.cleanUp = function (opt_blockToMakeSpaceFor) {
  // Only treat as a block if it's actually a block object (context menu passes true)
  const makeSpaceForBlock =
    opt_blockToMakeSpaceFor &&
    typeof opt_blockToMakeSpaceFor.getRootBlock === "function"
      ? opt_blockToMakeSpaceFor.getRootBlock()
      : null;

  this.setResizesEnabled(false);
  Blockly.Events.setGroup(true);

  // Get ordered top block columns
  const result = this.getOrderedTopBlockColumns_();
  let columns = result.cols;

  // Treat each group and its scripts as one cleanup unit. Group-owned stacks
  // must not also pass through the regular block layout below.
  const groups = this.getGroups().sort(function (a, b) {
    return a.x - b.x || a.y - b.y;
  });
  const groupedBlockIds = Object.create(null);
  groups.forEach(function (group) {
    group.blockIds.forEach(function (id) {
      groupedBlockIds[id] = true;
    });
  });
  columns.forEach(function (column) {
    column.blocks = column.blocks.filter(function (block) {
      return !groupedBlockIds[block.id];
    });
  });
  columns = columns.filter(function (column) {
    return column.blocks.length;
  });

  // Position blocks in columns
  let cursorX = 48;
  const maxWidths = result.maxWidths;

  if (groups.length) {
    let groupCursorY = 64;
    let widestGroup = 0;
    groups.forEach(function (group) {
      group.moveBy(cursorX - group.x, groupCursorY - group.y);
      groupCursorY += group.height + 72;
      widestGroup = Math.max(widestGroup, group.width);
    });
    cursorX += widestGroup + 96;
  }

  for (let c = 0; c < columns.length; c++) {
    const column = columns[c];
    let cursorY = 64;
    let maxWidth = 0;

    for (let b = 0; b < column.blocks.length; b++) {
      const block = column.blocks[b];
      const extraWidth = block === makeSpaceForBlock ? 380 : 0;
      const extraHeight = block === makeSpaceForBlock ? 480 : 72;
      const xy = block.getRelativeToSurfaceXY();

      if (cursorX - xy.x !== 0 || cursorY - xy.y !== 0) {
        block.moveBy(cursorX - xy.x, cursorY - xy.y);
      }

      const heightWidth = block.getHeightWidth();
      cursorY += heightWidth.height + extraHeight;

      const maxWidthWithComments = maxWidths[block.id] || 0;
      maxWidth = Math.max(
        maxWidth,
        Math.max(heightWidth.width + extraWidth, maxWidthWithComments)
      );
    }

    cursorX += maxWidth + 96;
  }

  // Reposition comments
  const topComments = this.getTopComments(false);
  for (let i = 0; i < topComments.length; i++) {
    const comment = topComments[i];
    if (comment.setVisible) {
      comment.setVisible(false);
      comment.needsAutoPositioning_ = true;
      comment.setVisible(true);
    }
  }

  Blockly.Events.setGroup(false);
  this.setResizesEnabled(true);
};

/**
 * Split the top blocks into ordered columns based on their x position.
 * @param {Array<!Blockly.BlockSvg>=} opt_blocks Restrict layout to these stacks.
 * @return {!Object} An object with cols and maxWidths.
 * @private
 */
Blockly.WorkspaceSvg.prototype.getOrderedTopBlockColumns_ = function (
  opt_blocks
) {
  const topBlocks = opt_blocks || this.getTopBlocks(false);
  const maxWidths = {};

  const topComments = this.getTopComments(false);

  // Calculate max widths from comments
  for (let i = 0; i < topComments.length; i++) {
    const comment = topComments[i];
    if (
      opt_blocks &&
      (!comment.block_ ||
        topBlocks.indexOf(comment.block_.getRootBlock()) === -1 ||
        !comment.isVisible())
    ) {
      continue;
    }
    if (comment.setVisible) {
      if (!opt_blocks) {
        comment.setVisible(false);
        comment.needsAutoPositioning_ = true;
        comment.setVisible(true);
      }

      const right = comment.getBoundingRectangle().bottomRight.x;

      // Get top block for stack
      const root = comment.block_.getRootBlock();
      const left = root.getBoundingRectangle().topLeft.x;
      maxWidths[root.id] = Math.max(right - left, maxWidths[root.id] || 0);
    }
  }

  // Group blocks into columns based on x position tolerance
  const cols = [];
  const TOLERANCE = 256;

  for (let i = 0; i < topBlocks.length; i++) {
    const topBlock = topBlocks[i];
    const position = topBlock.getRelativeToSurfaceXY();

    // Find the best matching column
    let bestCol = null;
    let bestError = TOLERANCE;

    for (let j = 0; j < cols.length; j++) {
      const err = Math.abs(position.x - cols[j].x);
      if (err < bestError) {
        bestError = err;
        bestCol = cols[j];
      }
    }

    if (bestCol) {
      // Add to existing column and update average x position
      bestCol.x = (bestCol.x * bestCol.count + position.x) / ++bestCol.count;
      bestCol.blocks.push(topBlock);
    } else {
      // Create a new column
      cols.push({ x: position.x, count: 1, blocks: [topBlock] });
    }
  }

  // Sort columns by x position
  cols.sort((a, b) => a.x - b.x);

  // Sort blocks in columns by y position
  for (let i = 0; i < cols.length; i++) {
    cols[i].blocks.sort(function (a, b) {
      return a.getRelativeToSurfaceXY().y - b.getRelativeToSurfaceXY().y;
    });
  }

  return { cols: cols, maxWidths: maxWidths, columnTolerance: TOLERANCE };
};

/**
 * Show the context menu for the workspace.
 * @param {!Event} e Mouse event.
 * @private
 */
Blockly.WorkspaceSvg.prototype.showContextMenu_ = function (e) {
  let usages;
  if (this.options.readOnly || this.isFlyout) {
    return;
  }
  const menuOptions = [];
  const topBlocks = this.getTopBlocks(true);
  const allBlocks = this.getAllBlocks(true);
  const eventGroup = Blockly.utils.genUid();
  const ws = this;

  // Options to undo/redo previous action.
  menuOptions.push(Blockly.ContextMenu.wsUndoOption(this));
  menuOptions.push(Blockly.ContextMenu.wsRedoOption(this));

  // Option to clean up blocks.
  if (this.scrollbar) {
    menuOptions.push(
      Blockly.ContextMenu.wsCleanupOption(this, topBlocks.length)
    );
  }

  if (this.options.collapse) {
    let hasCollapsedBlocks = false;
    let hasExpandedBlocks = false;
    for (let i = 0; i < topBlocks.length; i++) {
      let block = topBlocks[i];
      while (block) {
        if (block.isCollapsed()) {
          hasCollapsedBlocks = true;
        } else {
          hasExpandedBlocks = true;
        }
        block = block.getNextBlock();
      }
    }

    menuOptions.push(
      Blockly.ContextMenu.wsCollapseOption(hasExpandedBlocks, topBlocks)
    );

    menuOptions.push(
      Blockly.ContextMenu.wsExpandOption(hasCollapsedBlocks, topBlocks)
    );
  }

  // Option to add a workspace comment.
  if (this.options.comments) {
    menuOptions.push(Blockly.ContextMenu.workspaceCommentOption(ws, e));
  }
  menuOptions.push(Blockly.ContextMenu.workspaceGroupOption(ws, e));

  // Option to delete all blocks.
  // Count the number of blocks that are deletable.
  const deleteList = Blockly.WorkspaceSvg.buildDeleteList_(topBlocks);
  // Scratch-specific: don't count shadow blocks in delete count
  let deleteCount = 0;
  for (let i = 0; i < deleteList.length; i++) {
    if (!deleteList[i].isShadow()) {
      deleteCount++;
    }
  }

  const DELAY = 9;
  function deleteNext() {
    Blockly.Events.setGroup(eventGroup);
    const block = deleteList.shift();
    if (block) {
      if (block.workspace) {
        block.dispose(false, true);
        setTimeout(deleteNext, DELAY);
      } else {
        deleteNext();
      }
    }
    Blockly.Events.setGroup(false);
  }

  const deleteOption = {
    text:
      deleteCount == 1
        ? Blockly.Msg.DELETE_BLOCK
        : Blockly.Msg.DELETE_X_BLOCKS.replace("%1", String(deleteCount)),
    enabled: deleteCount > 0,
    callback: function () {
      if (ws.currentGesture_) {
        ws.currentGesture_.cancel();
      }
      if (deleteCount < 2) {
        deleteNext();
      } else {
        Blockly.confirm(
          Blockly.Msg.DELETE_ALL_BLOCKS.replace("%1", String(deleteCount)),
          function (ok) {
            if (ok) {
              deleteNext();
            }
          }
        );
      }
    },
  };
  menuOptions.push(deleteOption);

  // Option to delete all orphan blocks.
  // Count the number of blocks that are orphaned.
  let orphanCount = 0;
  for (let i = 0; i < allBlocks.length; i++) {
    const b = allBlocks[i];
    if (!!b.outputConnection && !b.parentBlock_) {
      orphanCount++;
    }
  }
  menuOptions.push(
    Blockly.ContextMenu.workspaceDeleteOrphansOption(ws, orphanCount)
  );

  // Option to delete unused local variables and lists.
  const map = ws.getVariableMap();
  let unusedVarCount = 0;
  let unusedListCount = 0;
  let unusedTableCount = 0;

  const vars = map.getVariablesOfType("");
  for (let i = 0; i < vars.length; i++) {
    if (vars[i].isLocal) {
      usages = map.getVariableUsesById(vars[i].getId());
      if (!usages || usages.length === 0) {
        unusedVarCount++;
      }
    }
  }

  const lists = map.getVariablesOfType(Blockly.LIST_VARIABLE_TYPE);
  for (let i = 0; i < lists.length; i++) {
    if (lists[i].isLocal) {
      usages = map.getVariableUsesById(lists[i].getId());
      if (!usages || usages.length === 0) {
        unusedListCount++;
      }
    }
  }

  const tables = map.getVariablesOfType(Blockly.TABLE_VARIABLE_TYPE);
  for (let i = 0; i < tables.length; i++) {
    if (tables[i].isLocal) {
      usages = map.getVariableUsesById(tables[i].getId());
      if (!usages || usages.length === 0) {
        unusedTableCount++;
      }
    }
  }

  menuOptions.push(
    Blockly.ContextMenu.workspaceCleanupUnusedVarsOption(
      ws,
      unusedVarCount,
      unusedListCount,
      unusedTableCount
    )
  );

  menuOptions.push(Blockly.ContextMenu.wsPasteOption(ws));

  Blockly.ContextMenu.show(e, menuOptions, this.RTL);
};

/**
 * Build a list of all deletable blocks that are reachable from the given
 * list of top blocks.
 * @param {!Array.<!Blockly.BlockSvg>} topBlocks The list of top blocks on the
 *     workspace.
 * @return {!Array.<!Blockly.BlockSvg>} A list of deletable blocks on the
 *     workspace.
 * @private
 */
Blockly.WorkspaceSvg.buildDeleteList_ = function (topBlocks) {
  let deleteList = [];
  function addDeletableBlocks(block) {
    if (block.isDeletable()) {
      deleteList = deleteList.concat(block.getDescendants(false));
    } else {
      const children = block.getChildren();
      for (let i = 0; i < children.length; i++) {
        addDeletableBlocks(children[i]);
      }
    }
  }
  for (let i = 0; i < topBlocks.length; i++) {
    addDeletableBlocks(topBlocks[i]);
  }
  return deleteList;
};

/**
 * Modify the block tree on the existing toolbox.
 * @param {Node|string} tree DOM tree of blocks, or text representation of same.
 */
Blockly.WorkspaceSvg.prototype.updateToolbox = function (tree) {
  tree = Blockly.Options.parseToolboxTree(tree);
  if (!tree) {
    if (this.options.languageTree) {
      throw "Can't nullify an existing toolbox.";
    }
    return; // No change (null to null).
  }
  if (!this.options.languageTree) {
    throw "Existing toolbox is null.  Can't create new toolbox.";
  }
  if (tree.getElementsByTagName("category").length) {
    if (!this.toolbox_) {
      throw "Existing toolbox has no categories.  Can't change mode.";
    }
    this.options.languageTree = tree;
    this.toolbox_.populate_(tree);
    this.toolbox_.position();
  } else {
    if (!this.flyout_) {
      throw "Existing toolbox has categories.  Can't change mode.";
    }
    this.options.languageTree = tree;
    this.flyout_.show(tree.childNodes);
  }
};

/**
 * Mark this workspace as the currently focused main workspace.
 */
Blockly.WorkspaceSvg.prototype.markFocused = function () {
  if (this.options.parentWorkspace) {
    this.options.parentWorkspace.markFocused();
  } else {
    Blockly.mainWorkspace = this;
    // We call e.preventDefault in many event handlers which means we
    // need to explicitly grab focus (e.g from a textarea) because
    // the browser will not do it for us.  How to do this is browser dependant.
    this.setBrowserFocus();
  }
};

/**
 * Set the workspace to have focus in the browser.
 * @private
 */
Blockly.WorkspaceSvg.prototype.setBrowserFocus = function () {
  // Blur whatever was focused since explcitly grabbing focus below does not
  // work in Edge.
  if (document.activeElement) {
    document.activeElement.blur();
  }
  try {
    // Focus the workspace SVG - this is for Chrome and Firefox.
    this.getParentSvg().focus();
  } catch (e) {
    // IE and Edge do not support focus on SVG elements. When that fails
    // above, get the injectionDiv (the workspace's parent) and focus that
    // instead.  This doesn't work in Chrome.
    try {
      // In IE11, use setActive (which is IE only) so the page doesn't scroll
      // to the workspace gaining focus.
      this.getParentSvg().parentNode.setActive();
    } catch (e) {
      // setActive support was discontinued in Edge so when that fails, call
      // focus instead.
      this.getParentSvg().parentNode.focus();
    }
  }
};

/**
 * Zooming the blocks centered in (x, y) coordinate with zooming in or out.
 * @param {number} x X coordinate of center.
 * @param {number} y Y coordinate of center.
 * @param {number} amount Amount of zooming
 *                        (negative zooms out and positive zooms in).
 */
Blockly.WorkspaceSvg.prototype.zoom = function (x, y, amount) {
  const speed = this.options.zoomOptions.scaleSpeed;
  const metrics = this.getMetrics();
  let center = this.getParentSvg().createSVGPoint();
  center.x = x;
  center.y = y;
  center = center.matrixTransform(this.getCanvas().getCTM().inverse());
  x = center.x;
  y = center.y;
  const canvas = this.getCanvas();
  // Scale factor.
  let scaleChange = Math.pow(speed, amount);
  // Clamp scale within valid range.
  const newScale = this.scale * scaleChange;
  if (newScale > this.options.zoomOptions.maxScale) {
    scaleChange = this.options.zoomOptions.maxScale / this.scale;
  } else if (newScale < this.options.zoomOptions.minScale) {
    scaleChange = this.options.zoomOptions.minScale / this.scale;
  }
  if (this.scale == newScale) {
    return; // No change in zoom.
  }
  if (this.scrollbar) {
    const matrix = canvas
      .getCTM()
      .translate(x * (1 - scaleChange), y * (1 - scaleChange))
      .scale(scaleChange);
    // newScale and matrix.a should be identical (within a rounding error).
    // ScrollX and scrollY are in pixels.
    this.scrollX = matrix.e - metrics.absoluteLeft;
    this.scrollY = matrix.f - metrics.absoluteTop;
  }
  this.setScale(newScale);
  // Hide the WidgetDiv without animation (zoom makes field out of place with div)
  Blockly.WidgetDiv.hide(true);
  Blockly.DropDownDiv.hideWithoutAnimation();
};

/**
 * Zooming the blocks centered in the center of view with zooming in or out.
 * @param {number} type Type of zooming (-1 zooming out and 1 zooming in).
 */
Blockly.WorkspaceSvg.prototype.zoomCenter = function (type) {
  const metrics = this.getMetrics();
  const x = metrics.viewWidth / 2;
  const y = metrics.viewHeight / 2;
  this.zoom(x, y, type);
};

/**
 * Zoom the blocks to fit in the workspace if possible.
 */
Blockly.WorkspaceSvg.prototype.zoomToFit = function () {
  const metrics = this.getMetrics();
  const blocksBox = this.getBlocksBoundingBox();
  let blocksWidth = blocksBox.width;
  let blocksHeight = blocksBox.height;
  if (!blocksWidth) {
    return; // Prevents zooming to infinity.
  }
  let workspaceWidth = metrics.viewWidth;
  const workspaceHeight = metrics.viewHeight;
  if (this.flyout_) {
    workspaceWidth -= this.flyout_.width_;
  }
  if (!this.scrollbar) {
    // Origin point of 0,0 is fixed, blocks will not scroll to center.
    blocksWidth += metrics.contentLeft;
    blocksHeight += metrics.contentTop;
  }
  const ratioX = workspaceWidth / blocksWidth;
  const ratioY = workspaceHeight / blocksHeight;
  this.setScale(Math.min(ratioX, ratioY));
  this.scrollCenter();
};

/**
 * Center the workspace.
 */
Blockly.WorkspaceSvg.prototype.scrollCenter = function () {
  if (!this.scrollbar) {
    // Can't center a non-scrolling workspace.
    console.warn("Tried to scroll a non-scrollable workspace.");
    return;
  }
  // Hide the WidgetDiv without animation (zoom makes field out of place with div)
  Blockly.WidgetDiv.hide(true);
  Blockly.DropDownDiv.hideWithoutAnimation();
  Blockly.hideChaff(false);
  const metrics = this.getMetrics();
  let x = (metrics.contentWidth - metrics.viewWidth) / 2;
  if (this.flyout_) {
    x -= this.flyout_.width_ / 2;
  }
  const y = (metrics.contentHeight - metrics.viewHeight) / 2;
  this.scrollbar.set(x, y);
};

/**
 * Scroll the workspace to center on the given block.
 * @param {?string} id ID of block center on.
 * @param {?number} offsetX Amount to offset the block in the X axis from the center.
 * @param {?number} offsetY Amount to offset the block in the Y axis from the center.
 * @public
 */
Blockly.WorkspaceSvg.prototype.centerOnBlock = function (id, offsetX, offsetY) {
  if (!this.scrollbar) {
    console.warn("Tried to scroll a non-scrollable workspace.");
    return;
  }

  const block = this.getBlockById(id);
  if (!block) {
    return;
  }

  // XY is in workspace coordinates.
  const xy = block.getRelativeToSurfaceXY();
  const heightWidth = {height: block.height, width: block.width};

  // Find the center of the block in workspace units.
  const blockCenterY = xy.y + heightWidth.height / 2;

  // In RTL the block's position is the top right of the block, not top left.
  const multiplier = this.RTL ? -1 : 1;
  const blockCenterX = xy.x + (multiplier * heightWidth.width) / 2;

  // Workspace scale, used to convert from workspace coordinates to pixels.
  const scale = this.scale;

  // Center in pixels.  0, 0 is at the workspace origin.  These numbers may
  // be negative.
  const pixelX = blockCenterX * scale;
  const pixelY = blockCenterY * scale;

  const metrics = this.getMetrics();

  // Scrolling to here would put the block in the top-left corner of the
  // visible workspace.
  const scrollToBlockX = pixelX - metrics.contentLeft;
  const scrollToBlockY = pixelY - metrics.contentTop;

  // viewHeight and viewWidth are in pixels.
  const halfViewWidth = metrics.viewWidth / 2;
  const halfViewHeight = metrics.viewHeight / 2;

  // Put the block in the center of the visible workspace instead.
  const scrollToCenterX = (scrollToBlockX - halfViewWidth) - offsetX;
  const scrollToCenterY = (scrollToBlockY - halfViewHeight) - offsetY;

  Blockly.hideChaff();
  this.scrollbar.set(scrollToCenterX, scrollToCenterY);
};

/**
 * Set the workspace's zoom factor.
 * @param {number} newScale Zoom factor.
 */
Blockly.WorkspaceSvg.prototype.setScale = function (newScale) {
  if (
    this.options.zoomOptions.maxScale &&
    newScale > this.options.zoomOptions.maxScale
  ) {
    newScale = this.options.zoomOptions.maxScale;
  } else if (
    this.options.zoomOptions.minScale &&
    newScale < this.options.zoomOptions.minScale
  ) {
    newScale = this.options.zoomOptions.minScale;
  }
  this.scale = newScale;
  if (this.grid_) {
    this.grid_.update(this.scale);
  }
  if (this.scrollbar) {
    this.scrollbar.resize();
  } else {
    this.translate(this.scrollX, this.scrollY);
  }
  Blockly.hideChaff(false);
  if (this.flyout_) {
    // No toolbox, resize flyout.
    this.flyout_.reflow();
  }
  this.queueIntersectionCheck();
};

/**
 * Scroll the workspace by a specified amount, keeping in the bounds.
 * Be sure to set this.startDragMetrics with cached metrics before calling.
 * @param {number} x Target X to scroll to
 * @param {number} y Target Y to scroll to
 */
Blockly.WorkspaceSvg.prototype.scroll = function (x, y) {
  const metrics = this.startDragMetrics; // Cached values
  x = Math.min(x, -metrics.contentLeft);
  y = Math.min(y, -metrics.contentTop);
  x = Math.max(
    x,
    metrics.viewWidth - metrics.contentLeft - metrics.contentWidth
  );
  y = Math.max(
    y,
    metrics.viewHeight - metrics.contentTop - metrics.contentHeight
  );
  // When the workspace starts scrolling, hide the WidgetDiv without animation.
  // This is to prevent a dispoal animation from happening in the wrong location.
  Blockly.WidgetDiv.hide(true);
  Blockly.DropDownDiv.hideWithoutAnimation();
  // Move the scrollbars and the page will scroll automatically.
  this.scrollbar.set(-x - metrics.contentLeft, -y - metrics.contentTop);
};

/**
 * Update the workspace's stack glow radius to be proportional to scale.
 * Ensures that stack glows always appear to be a fixed size.
 */
Blockly.WorkspaceSvg.prototype.updateStackGlowScale_ = function () {
  // No such def in the flyout workspace.
  if (this.options.stackGlowBlur) {
    this.options.stackGlowBlur.setAttribute(
      "stdDeviation",
      Blockly.Colours.stackGlowSize / this.scale
    );
  }
};

/**
 * Get the dimensions of the given workspace component, in pixels.
 * @param {Blockly.Toolbox|Blockly.Flyout} elem The element to get the
 *     dimensions of, or null.  It should be a toolbox or flyout, and should
 *     implement getWidth() and getHeight().
 * @return {!Object} An object containing width and height attributes, which
 *     will both be zero if elem did not exist.
 * @private
 */
Blockly.WorkspaceSvg.getDimensionsPx_ = function (elem) {
  let width = 0;
  let height = 0;
  if (elem) {
    width = elem.getWidth();
    height = elem.getHeight();
  }
  return {
    width: width,
    height: height,
  };
};

/**
 * Get the content dimensions of the given workspace, taking into account
 * whether or not it is scrollable and what size the workspace div is on screen.
 * @param {!Blockly.WorkspaceSvg} ws The workspace to measure.
 * @param {!Object} svgSize An object containing height and width attributes in
 *     CSS pixels.  Together they specify the size of the visible workspace, not
 *     including areas covered up by the toolbox.
 * @return {!Object} The dimensions of the contents of the given workspace, as
 *     an object containing at least
 *     - height and width in pixels
 *     - left and top in pixels relative to the workspace origin.
 * @private
 */
Blockly.WorkspaceSvg.getContentDimensions_ = function (ws, svgSize) {
  if (ws.scrollbar) {
    return Blockly.WorkspaceSvg.getContentDimensionsBounded_(ws, svgSize);
  } else {
    return Blockly.WorkspaceSvg.getContentDimensionsExact_(ws);
  }
};

/**
 * Get the bounding box for all workspace contents, in pixels.
 * @param {!Blockly.WorkspaceSvg} ws The workspace to inspect.
 * @return {!Object} The dimensions of the contents of the given workspace, as
 *     an object containing
 *     - height and width in pixels
 *     - left, right, top and bottom in pixels relative to the workspace origin.
 * @private
 */
Blockly.WorkspaceSvg.getContentDimensionsExact_ = function (ws) {
  // Block bounding box is in workspace coordinates.
  const blockBox = ws.getBlocksBoundingBox();
  const scale = ws.scale;

  // Convert to pixels.
  const width = blockBox.width * scale;
  const height = blockBox.height * scale;
  const left = blockBox.x * scale;
  const top = blockBox.y * scale;

  return {
    left: left,
    top: top,
    right: left + width,
    bottom: top + height,
    width: width,
    height: height,
  };
};

/**
 * Calculate the size of a scrollable workspace, which should include room for a
 * half screen border around the workspace contents.
 * @param {!Blockly.WorkspaceSvg} ws The workspace to measure.
 * @param {!Object} svgSize An object containing height and width attributes in
 *     CSS pixels.  Together they specify the size of the visible workspace, not
 *     including areas covered up by the toolbox.
 * @return {!Object} The dimensions of the contents of the given workspace, as
 *     an object containing
 *     - height and width in pixels
 *     - left and top in pixels relative to the workspace origin.
 * @private
 */
Blockly.WorkspaceSvg.getContentDimensionsBounded_ = function (ws, svgSize) {
  const content = Blockly.WorkspaceSvg.getContentDimensionsExact_(ws);

  // View height and width are both in pixels, and are the same as the SVG size.
  const viewWidth = svgSize.width;
  const viewHeight = svgSize.height;
  const halfWidth = viewWidth / 2;
  const halfHeight = viewHeight / 2;

  // Add a border around the content that is at least half a screenful wide.
  // Ensure border is wide enough that blocks can scroll over entire screen.
  const left = Math.min(content.left - halfWidth, content.right - viewWidth);
  const right = Math.max(content.right + halfWidth, content.left + viewWidth);

  const top = Math.min(content.top - halfHeight, content.bottom - viewHeight);
  const bottom = Math.max(
    content.bottom + halfHeight,
    content.top + viewHeight
  );

  const dimensions = {
    left: left,
    top: top,
    height: bottom - top,
    width: right - left,
  };
  return dimensions;
};

/**
 * Return an object with all the metrics required to size scrollbars for a
 * top level workspace.  The following properties are computed:
 * Coordinate system: pixel coordinates.
 * .viewHeight: Height of the visible rectangle,
 * .viewWidth: Width of the visible rectangle,
 * .contentHeight: Height of the contents,
 * .contentWidth: Width of the content,
 * .viewTop: Offset of top edge of visible rectangle from parent,
 * .viewLeft: Offset of left edge of visible rectangle from parent,
 * .contentTop: Offset of the top-most content from the y=0 coordinate,
 * .contentLeft: Offset of the left-most content from the x=0 coordinate.
 * .absoluteTop: Top-edge of view.
 * .absoluteLeft: Left-edge of view.
 * .toolboxWidth: Width of toolbox, if it exists.  Otherwise zero.
 * .toolboxHeight: Height of toolbox, if it exists.  Otherwise zero.
 * .flyoutWidth: Width of the flyout if it is always open.  Otherwise zero.
 * .flyoutHeight: Height of flyout if it is always open.  Otherwise zero.
 * .toolboxPosition: Top, bottom, left or right.
 * @return {!Object} Contains size and position metrics of a top level
 *   workspace.
 * @private
 * @this Blockly.WorkspaceSvg
 */
Blockly.WorkspaceSvg.getTopLevelWorkspaceMetrics_ = function () {
  const toolboxDimensions = Blockly.WorkspaceSvg.getDimensionsPx_(
    this.toolbox_
  );
  const flyoutDimensions = Blockly.WorkspaceSvg.getDimensionsPx_(this.flyout_);

  // Contains height and width in CSS pixels.
  // svgSize is equivalent to the size of the injectionDiv at this point.
  const svgSize = Blockly.svgSize(this.getParentSvg());
  if (this.toolbox_) {
    svgSize.width -= toolboxDimensions.width;
  }

  // svgSize is now the space taken up by the Blockly workspace, not including
  // the toolbox.
  const contentDimensions = Blockly.WorkspaceSvg.getContentDimensions_(
    this,
    svgSize
  );

  let absoluteLeft = 0;
  if (this.toolbox_ && this.toolboxPosition == Blockly.TOOLBOX_AT_LEFT) {
    absoluteLeft = toolboxDimensions.width;
  }
  const absoluteTop = 0;

  const metrics = {
    contentHeight: contentDimensions.height,
    contentWidth: contentDimensions.width,
    contentTop: contentDimensions.top,
    contentLeft: contentDimensions.left,

    viewHeight: svgSize.height,
    viewWidth: svgSize.width,
    viewTop: -this.scrollY, // Must be in pixels, somehow.
    viewLeft: -this.scrollX, // Must be in pixels, somehow.

    absoluteTop: absoluteTop,
    absoluteLeft: absoluteLeft,

    toolboxWidth: toolboxDimensions.width,
    toolboxHeight: toolboxDimensions.height,

    flyoutWidth: flyoutDimensions.width,
    flyoutHeight: flyoutDimensions.height,

    toolboxPosition: this.toolboxPosition,
  };
  return metrics;
};

/**
 * Sets the X/Y translations of a top level workspace to match the scrollbars.
 * @param {!Object} xyRatio Contains an x and/or y property which is a float
 *     between 0 and 1 specifying the degree of scrolling.
 * @private
 * @this Blockly.WorkspaceSvg
 */
Blockly.WorkspaceSvg.setTopLevelWorkspaceMetrics_ = function (xyRatio) {
  if (!this.scrollbar) {
    throw "Attempt to set top level workspace scroll without scrollbars.";
  }
  const metrics = this.getMetrics();
  if (goog.isNumber(xyRatio.x)) {
    this.scrollX = -metrics.contentWidth * xyRatio.x - metrics.contentLeft;
  }
  if (goog.isNumber(xyRatio.y)) {
    this.scrollY = -metrics.contentHeight * xyRatio.y - metrics.contentTop;
  }
  const x = this.scrollX + metrics.absoluteLeft;
  const y = this.scrollY + metrics.absoluteTop;
  this.translate(x, y);
  if (this.grid_) {
    this.grid_.moveTo(x, y);
  }
};

/**
 * Update whether this workspace has resizes enabled.
 * If enabled, workspace will resize when appropriate.
 * If disabled, workspace will not resize until re-enabled.
 * Use to avoid resizing during a batch operation, for performance.
 * @param {boolean} enabled Whether resizes should be enabled.
 */
Blockly.WorkspaceSvg.prototype.setResizesEnabled = function (enabled) {
  const reenabled = !this.resizesEnabled_ && enabled;
  this.resizesEnabled_ = enabled;
  if (reenabled) {
    // Newly enabled.  Trigger a resize.
    this.resizeContents();
  }
};

/**
 * Update whether this workspace has toolbox refreshes enabled.
 * If enabled, the toolbox will refresh when appropriate.
 * If disabled, workspace will not refresh until re-enabled.
 * Use to avoid refreshing during a batch operation, for performance.
 * @param {boolean} enabled Whether refreshes should be enabled.
 */
Blockly.WorkspaceSvg.prototype.setToolboxRefreshEnabled = function (enabled) {
  const reenabled = !this.toolboxRefreshEnabled_ && enabled;
  this.toolboxRefreshEnabled_ = enabled;
  if (reenabled) {
    // Newly enabled.  Trigger a refresh.
    this.refreshToolboxSelection_();
  }
};

/**
 * Dispose of all blocks in workspace, with an optimization to prevent resizes.
 */
Blockly.WorkspaceSvg.prototype.clear = function () {
  this.setResizesEnabled(false);
  Blockly.WorkspaceSvg.superClass_.clear.call(this);
  this.setResizesEnabled(true);
};

/**
 * Register a callback function associated with a given key, for clicks on
 * buttons and labels in the flyout.
 * For instance, a button specified by the XML
 * <button text="create variable" callbackKey="CREATE_VARIABLE"></button>
 * should be matched by a call to
 * registerButtonCallback("CREATE_VARIABLE", yourCallbackFunction).
 * @param {string} key The name to use to look up this function.
 * @param {function(!Blockly.FlyoutButton)} func The function to call when the
 *     given button is clicked.
 */
Blockly.WorkspaceSvg.prototype.registerButtonCallback = function (key, func) {
  goog.asserts.assert(
    goog.isFunction(func),
    "Button callbacks must be functions."
  );
  this.flyoutButtonCallbacks_[key] = func;
};

/**
 * Get the callback function associated with a given key, for clicks on buttons
 * and labels in the flyout.
 * @param {string} key The name to use to look up the function.
 * @return {?function(!Blockly.FlyoutButton)} The function corresponding to the
 *     given key for this workspace; null if no callback is registered.
 */
Blockly.WorkspaceSvg.prototype.getButtonCallback = function (key) {
  const result = this.flyoutButtonCallbacks_[key];
  return result ? result : null;
};

/**
 * Remove a callback for a click on a button in the flyout.
 * @param {string} key The name associated with the callback function.
 */
Blockly.WorkspaceSvg.prototype.removeButtonCallback = function (key) {
  this.flyoutButtonCallbacks_[key] = null;
};

/**
 * Register a callback function associated with a given key, for populating
 * custom toolbox categories in this workspace.  See the variable and procedure
 * categories as an example.
 * @param {string} key The name to use to look up this function.
 * @param {function(!Blockly.Workspace):!Array.<!Element>} func The function to
 *     call when the given toolbox category is opened.
 */
Blockly.WorkspaceSvg.prototype.registerToolboxCategoryCallback = function (
  key,
  func
) {
  goog.asserts.assert(
    goog.isFunction(func),
    "Toolbox category callbacks must be functions."
  );
  this.toolboxCategoryCallbacks_[key] = func;
};

/**
 * Get the callback function associated with a given key, for populating
 * custom toolbox categories in this workspace.
 * @param {string} key The name to use to look up the function.
 * @return {?function(!Blockly.Workspace):!Array.<!Element>} The function
 *     corresponding to the given key for this workspace, or null if no function
 *     is registered.
 */
Blockly.WorkspaceSvg.prototype.getToolboxCategoryCallback = function (key) {
  const result = this.toolboxCategoryCallbacks_[key];
  return result ? result : null;
};

/**
 * Remove a callback for a click on a custom category's name in the toolbox.
 * @param {string} key The name associated with the callback function.
 */
Blockly.WorkspaceSvg.prototype.removeToolboxCategoryCallback = function (key) {
  this.toolboxCategoryCallbacks_[key] = null;
};

/**
 * Look up the gesture that is tracking this touch stream on this workspace.
 * May create a new gesture.
 * @param {!Event} e Mouse event or touch event
 * @return {Blockly.Gesture} The gesture that is tracking this touch stream,
 *     or null if no valid gesture exists.
 * @package
 */
Blockly.WorkspaceSvg.prototype.getGesture = function (e) {
  const isStart = e.type == "mousedown" || e.type == "touchstart";

  const gesture = this.currentGesture_;
  if (gesture) {
    if (isStart && gesture.hasStarted()) {
      // That's funny.  We must have missed a mouse up.
      // Cancel it, rather than try to retrieve all of the state we need.
      gesture.cancel();
      return null;
    }
    return gesture;
  }

  // No gesture existed on this workspace, but this looks like the start of a
  // new gesture.
  if (isStart) {
    this.currentGesture_ = new Blockly.Gesture(e, this);
    return this.currentGesture_;
  }
  // No gesture existed and this event couldn't be the start of a new gesture.
  return null;
};

/**
 * Clear the reference to the current gesture.
 * @package
 */
Blockly.WorkspaceSvg.prototype.clearGesture = function () {
  this.currentGesture_ = null;

  if (this.checkProcedureReturnAfterGesture_) {
    this.processProcedureReturnsChanged_();
  }
};

/**
 * Cancel the current gesture, if one exists.
 * @package
 */
Blockly.WorkspaceSvg.prototype.cancelCurrentGesture = function () {
  if (this.currentGesture_) {
    this.currentGesture_.cancel();
  }
};

/**
 * Don't even think about using this function before talking to rachel-fenichel.
 *
 * Force a drag to start without clicking and dragging the block itself.  Used
 * to attach duplicated blocks to the mouse pointer.
 * @param {!Object} fakeEvent An object with the properties needed to start a
 *     drag, including clientX and clientY.
 * @param {!Blockly.BlockSvg} block The block to start dragging.
 * @package
 */
Blockly.WorkspaceSvg.prototype.startDragWithFakeEvent = function (
  fakeEvent,
  block
) {
  Blockly.Touch.clearTouchIdentifier();
  Blockly.Touch.checkTouchIdentifier(fakeEvent);
  const gesture = block.workspace.getGesture(fakeEvent);
  gesture.forceStartBlockDrag(fakeEvent, block);
};

/**
 * Get the audio manager for this workspace.
 * @return {Blockly.WorkspaceAudio} The audio manager for this workspace.
 */
Blockly.WorkspaceSvg.prototype.getAudioManager = function () {
  return this.audioManager_;
};

/**
 * Get the grid object for this workspace, or null if there is none.
 * @return {Blockly.Grid} The grid object for this workspace.
 * @package
 */
Blockly.WorkspaceSvg.prototype.getGrid = function () {
  return this.grid_;
};
