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
 * @fileoverview Variable input field.
 * @author fraser@google.com (Neil Fraser)
 */

import goog from "../closure-library/closure/goog/base.js";
import Blockly from "./blockly_namespace.js";
import "./field_dropdown.js";
import "./msg.js";
import "./variable_model.js";
import "./variables.js";
import "../closure-library/closure/goog/asserts/asserts.js";
import "../closure-library/closure/goog/string/string.js";

/**
 * Class for a variable's dropdown field.
 * @param {?string} varname The default name for the variable.  If null,
 *     a unique variable name will be generated.
 * @param {Function=} opt_validator A function that is executed when a new
 *     option is selected.  Its sole argument is the new option value.
 * @param {Array.<string>} opt_variableTypes A list of the types of variables to
 *     include in the dropdown.
 * @param {boolean=} opt_allowEmpty Whether the field may have no variable.
 * @param {Array.<string>=} opt_valueTypes A list of declared value types to
 *     include in the dropdown.
 * @extends {Blockly.FieldDropdown}
 * @constructor
 */
Blockly.FieldVariable = function (
  varname,
  opt_validator,
  opt_variableTypes,
  opt_allowEmpty,
  opt_valueTypes
) {
  // The FieldDropdown constructor would call setValue, which might create a
  // spurious variable.  Just do the relevant parts of the constructor.
  this.menuGenerator_ = Blockly.FieldVariable.dropdownCreate;
  this.size_ = new goog.math.Size(
    Blockly.BlockSvg.FIELD_WIDTH,
    Blockly.BlockSvg.FIELD_HEIGHT
  );
  this.setValidator(opt_validator);
  // TODO (blockly #1499): Add opt_default_type to match default value.
  // If not set, ''.
  this.defaultVariableName = varname || "";
  const hasSingleVarType = opt_variableTypes && opt_variableTypes.length == 1;
  this.defaultType_ = hasSingleVarType ? opt_variableTypes[0] : "";
  this.variableTypes = opt_variableTypes;
  this.valueTypes = opt_valueTypes;
  this.allowEmpty_ = !!opt_allowEmpty;
  this.addArgType("variable");

  this.value_ = null;
};
goog.inherits(Blockly.FieldVariable, Blockly.FieldDropdown);

/**
 * Construct a FieldVariable from a JSON arg object,
 * dereferencing any string table references.
 * @param {!Object} options A JSON object with options (variable,
 *                          variableTypes, and defaultType).
 * @returns {!Blockly.FieldVariable} The new field instance.
 * @package
 * @nocollapse
 */
Blockly.FieldVariable.fromJson = function (options) {
  const varname = Blockly.utils.replaceMessageReferences(options["variable"]);
  const variableTypes = options["variableTypes"];
  return new Blockly.FieldVariable(
    varname,
    null,
    variableTypes,
    options["allowEmpty"],
    options["valueTypes"]
  );
};

/**
 * Initialize everything needed to render this field.  This includes making sure
 * that the field's value is valid.
 * @public
 */
Blockly.FieldVariable.prototype.init = function () {
  if (this.fieldGroup_) {
    // Dropdown has already been initialized once.
    return;
  }
  Blockly.FieldVariable.superClass_.init.call(this);

  // TODO (blockly #1010): Change from init/initModel to initView/initModel
  this.initModel();
};

/**
 * Initialize the model for this field if it has not already been initialized.
 * If the value has not been set to a variable by the first render, we make up a
 * variable rather than let the value be invalid.
 * @package
 */
Blockly.FieldVariable.prototype.initModel = function () {
  if (this.variable_) {
    return; // Initialization already happened.
  }
  this.workspace_ = this.sourceBlock_.workspace;
  // Initialize this field if it's in a broadcast block in the flyout
  let variable = this.initFlyoutBroadcast_(this.workspace_);
  if (!variable) {
    variable = this.getFirstVariable_();
  }
  if (!variable) {
    if (this.allowEmpty_) {
      this.variable_ = null;
      this.value_ = null;
      this.setText("");
      return;
    }
    variable = Blockly.Variables.getOrCreateVariablePackage(
      this.workspace_,
      null,
      this.defaultVariableName,
      this.defaultType_
    );
  }
  // Don't fire a change event for this setValue.  It would have null as the
  // old value, which is not valid.
  Blockly.Events.disable();
  try {
    this.setValue(variable.getId());
  } finally {
    Blockly.Events.enable();
  }
};

/**
 * Get the first existing variable matching this field's allowed types.
 * @return {?Blockly.VariableModel} The first matching variable, or null.
 * @private
 */
Blockly.FieldVariable.prototype.getFirstVariable_ = function () {
  if (!this.workspace_) {
    return null;
  }
  const variableTypes = this.getVariableTypes_();
  let variables = [];
  for (let i = 0; i < variableTypes.length; i++) {
    variables = variables.concat(
      this.workspace_.getVariablesOfType(variableTypes[i])
    );
  }
  variables = variables.filter(this.valueTypeIsAllowed_.bind(this));
  variables.sort(Blockly.VariableModel.compareByName);
  return variables.length ? variables[0] : null;
};

/**
 * Initialize broadcast blocks in the flyout.
 * Implicit deletion of broadcast messages from the scratch vm may cause
 * broadcast blocks in the flyout to change which variable they display as the
 * selected option when the workspace is refreshed.
 * Re-sort the broadcast messages by name, and set the field value to the id
 * of the variable that comes first in sorted order.
 * @param {!Blockly.Workspace} workspace The flyout workspace containing the
 * broadcast block.
 * @return {string} The variable of type 'broadcast_msg' that comes
 * first in sorted order.
 */
Blockly.FieldVariable.prototype.initFlyoutBroadcast_ = function (workspace) {
  // Using shorter name for this constant
  const broadcastMsgType = Blockly.BROADCAST_MESSAGE_VARIABLE_TYPE;
  const broadcastVars = workspace.getVariablesOfType(broadcastMsgType);
  if (
    workspace.isFlyout &&
    this.defaultType_ == broadcastMsgType &&
    broadcastVars.length != 0
  ) {
    broadcastVars.sort(Blockly.VariableModel.compareByName);
    return broadcastVars[0];
  }
};

/**
 * Dispose of this field.
 * @public
 */
Blockly.FieldVariable.dispose = function () {
  Blockly.FieldVariable.superClass_.dispose.call(this);
  this.workspace_ = null;
  this.variableMap_ = null;
};

/**
 * Attach this field to a block.
 * @param {!Blockly.Block} block The block containing this field.
 */
Blockly.FieldVariable.prototype.setSourceBlock = function (block) {
  goog.asserts.assert(
    !block.isShadow(),
    "Variable fields are not allowed to exist on shadow blocks."
  );
  Blockly.FieldVariable.superClass_.setSourceBlock.call(this, block);
};

/**
 * Get the variable's ID.
 * @return {string} Current variable's ID.
 */
Blockly.FieldVariable.prototype.getValue = function () {
  return this.variable_ ? this.variable_.getId() : null;
};

/**
 * Get the text from this field, which is the selected variable's name.
 * @return {string} The selected variable's name, or the empty string if no
 *     variable is selected.
 */
Blockly.FieldVariable.prototype.getText = function () {
  return this.variable_ ? this.variable_.name : "";
};

/**
 * Get the variable model for the selected variable.
 * Not guaranteed to be in the variable map on the workspace (e.g. if accessed
 * after the variable has been deleted).
 * @return {?Blockly.VariableModel} the selected variable, or null if none was
 *     selected.
 * @package
 */
Blockly.FieldVariable.prototype.getVariable = function () {
  return this.variable_;
};

/**
 * Check whether a variable's declared value type should appear in this field.
 * @param {!Blockly.VariableModel} variable Variable to check.
 * @return {boolean} Whether the variable should appear.
 * @private
 */
Blockly.FieldVariable.prototype.valueTypeIsAllowed_ = function (variable) {
  return (
    !this.valueTypes ||
    this.valueTypes.indexOf(variable.valueType || "Any") !== -1
  );
};

/**
 * Set the variable ID.
 * @param {string} id New variable ID, which must reference an existing
 *     variable.
 */
Blockly.FieldVariable.prototype.setValue = function (id) {
  const workspace = this.sourceBlock_.workspace;
  const variable = Blockly.Variables.getVariable(workspace, id);

  if (!variable) {
    console.warn("Variable id doesn't point to a real variable!  ID was " + id);
    return;
  }
  // Type checks!
  const type = variable.type;
  if (!this.typeIsAllowed_(type)) {
    throw new Error(
      "Variable type doesn't match this field!  Type was " + type
    );
  }
  if (this.sourceBlock_ && Blockly.Events.isEnabled()) {
    const oldValue = this.variable_ ? this.variable_.getId() : null;
    Blockly.Events.fire(
      new Blockly.Events.BlockChange(
        this.sourceBlock_,
        "field",
        this.name,
        oldValue,
        id
      )
    );
  }
  this.variable_ = variable;
  this.value_ = id;
  this.setText(variable.name);
  if (this.sourceBlock_.updateVariable_) {
    this.sourceBlock_.updateVariable_();
  }
};

/**
 * Check whether the given variable type is allowed on this field.
 * @param {string} type The type to check.
 * @return {boolean} True if the type is in the list of allowed types.
 * @private
 */
Blockly.FieldVariable.prototype.typeIsAllowed_ = function (type) {
  const typeList = this.getVariableTypes_();
  if (!typeList) {
    return true; // If it's null, all types are valid.
  }
  for (let i = 0; i < typeList.length; i++) {
    if (type == typeList[i]) {
      return true;
    }
  }
  return false;
};

/**
 * Return a list of variable types to include in the dropdown.
 * @return {!Array.<string>} Array of variable types.
 * @throws {Error} if variableTypes is an empty array.
 * @private
 */
Blockly.FieldVariable.prototype.getVariableTypes_ = function () {
  // TODO (#1513): Try to avoid calling this every time the field is edited.
  let variableTypes = this.variableTypes;
  if (variableTypes === null) {
    // If variableTypes is null, return all variable types.
    if (this.sourceBlock_) {
      const workspace = this.sourceBlock_.workspace;
      return workspace.getVariableTypes();
    }
  }
  variableTypes = variableTypes || [""];
  if (variableTypes.length == 0) {
    // Throw an error if variableTypes is an empty list.
    const name = this.getText();
    throw new Error(
      "'variableTypes' of field variable " + name + " was an empty list"
    );
  }
  return variableTypes;
};

/**
 * Return a sorted list of variable names for variable dropdown menus.
 * Include a special option at the end for creating a new variable name.
 * @return {!Array.<string>} Array of variable names.
 * @this {Blockly.FieldVariable}
 */
Blockly.FieldVariable.dropdownCreate = function () {
  let variableModelList, editText, deleteText;
  const newVariableOptionId = Blockly.NEW_VARIABLE_OPTION_ID;
  variableModelList = [];
  const name = this.getText();
  let workspace = null;
  if (this.sourceBlock_) {
    workspace = this.sourceBlock_.workspace;
  }
  if (workspace) {
    const variableTypes = this.getVariableTypes_();
    variableModelList = [];
    // Get a copy of the list, so that adding rename and new variable options
    // doesn't modify the workspace's list.
    for (let i = 0; i < variableTypes.length; i++) {
      const variableType = variableTypes[i];
      let variables = workspace.getVariablesOfType(variableType);
      variables = variables.filter(this.valueTypeIsAllowed_.bind(this));
      variableModelList = variableModelList.concat(variables);

      const potentialVarMap = workspace.getPotentialVariableMap();
      if (potentialVarMap) {
        let potentialVars = potentialVarMap.getVariablesOfType(variableType);
        potentialVars = potentialVars.filter(
          this.valueTypeIsAllowed_.bind(this)
        );
        variableModelList = variableModelList.concat(potentialVars);
      }
    }
  }
  const localVariableModels = [];
  const globalVariableModels = [];
  for (let i = 0; i < variableModelList.length; i++) {
    let variableForScope = variableModelList[i];
    if (workspace && workspace.isFlyout && workspace.targetWorkspace) {
      variableForScope =
        workspace.targetWorkspace.getVariableById(
          variableModelList[i].getId()
        ) || variableForScope;
    }
    if (variableForScope.isLocal) {
      localVariableModels.push(variableModelList[i]);
    } else {
      globalVariableModels.push(variableModelList[i]);
    }
  }
  localVariableModels.sort(Blockly.VariableModel.compareByName);
  globalVariableModels.sort(Blockly.VariableModel.compareByName);

  const options = [];
  for (let i = 0; i < localVariableModels.length; i++) {
    // Set the uuid as the internal representation of the variable.
    options.push([localVariableModels[i].name, localVariableModels[i].getId()]);
  }
  if (localVariableModels.length && globalVariableModels.length) {
    options.push(Blockly.FieldDropdown.SEPARATOR);
  }
  for (let i = 0; i < globalVariableModels.length; i++) {
    options.push([
      globalVariableModels[i].name,
      globalVariableModels[i].getId(),
    ]);
  }
  if (this.defaultType_ == Blockly.BROADCAST_MESSAGE_VARIABLE_TYPE) {
    options.push(Blockly.FieldDropdown.SEPARATOR);
    options.push([
      Blockly.Msg.NEW_BROADCAST_MESSAGE,
      Blockly.NEW_BROADCAST_MESSAGE_ID,
    ]);
    if (!this.variable_) {
      return options;
    }

    options.push([Blockly.Msg.RENAME_BROADCAST, Blockly.RENAME_BROADCAST_ID]);
    options.push([
      Blockly.Msg.DELETE_BROADCAST.replace("%1", name),
      Blockly.DELETE_BROADCAST_ID,
    ]);
    return options;
  }

  let createNewText;
  let createNewType;
  if (this.defaultType_ == Blockly.TABLE_VARIABLE_TYPE) {
    createNewText = Blockly.Msg.NEW_TABLE_OPTION;
    createNewType = Blockly.TABLE_VARIABLE_TYPE;
  } else if (this.defaultType_ == Blockly.LIST_VARIABLE_TYPE) {
    createNewText = Blockly.Msg.NEW_LIST_OPTION;
    createNewType = Blockly.LIST_VARIABLE_TYPE;
  } else {
    createNewText = Blockly.Msg.NEW_VARIABLE_OPTION;
    createNewType = "";
  }
  options.push(Blockly.FieldDropdown.SEPARATOR);
  options.push([createNewText, newVariableOptionId]);

  // When there is no selected variable yet, still offer creation action.
  if (!this.variable_) {
    this.newVariableType_ = createNewType;
    return options;
  }

  // Scalar variables, lists, and tables have the same backing action, but the option
  // text is different.
  if (this.defaultType_ == Blockly.TABLE_VARIABLE_TYPE) {
    editText = Blockly.Msg.EDIT_TABLE;
    deleteText = Blockly.Msg.DELETE_TABLE;
  } else if (this.defaultType_ == Blockly.LIST_VARIABLE_TYPE) {
    editText = Blockly.Msg.EDIT_LIST;
    deleteText = Blockly.Msg.DELETE_LIST;
  } else {
    editText = Blockly.Msg.EDIT_VARIABLE;
    deleteText = Blockly.Msg.DELETE_VARIABLE;
  }
  options.push([editText, Blockly.EDIT_VARIABLE_ID]);
  options.push([deleteText.replace("%1", name), Blockly.DELETE_VARIABLE_ID]);

  this.newVariableType_ = createNewType;
  return options;
};

/**
 * Handle the selection of an item in the variable dropdown menu.
 * Special case the 'Edit variable...', 'Delete variable...',
 * 'New message...', 'Rename broadcast...', and 'Delete broadcast...' options.
 * In the edit case, prompt the user for its updated properties.
 * @param {!goog.ui.Menu} menu The Menu component clicked.
 * @param {!goog.ui.MenuItem} menuItem The MenuItem selected within menu.
 */
Blockly.FieldVariable.prototype.onItemSelected = function (menu, menuItem) {
  let thisField, updateField;
  const id = menuItem.getValue();
  if (this.sourceBlock_ && this.sourceBlock_.workspace) {
    const workspace = this.sourceBlock_.workspace;
    if (id == Blockly.EDIT_VARIABLE_ID) {
      // Edit variable.
      Blockly.Variables.editVariable(workspace, this.variable_);
      return;
    } else if (id == Blockly.DELETE_VARIABLE_ID) {
      // Delete variable.
      workspace.deleteVariableById(this.variable_.getId());
      return;
    } else if (id == Blockly.RENAME_BROADCAST_ID) {
      // Rename broadcast.
      Blockly.Variables.editVariable(workspace, this.variable_);
      return;
    } else if (id == Blockly.DELETE_BROADCAST_ID) {
      // Delete broadcast.
      workspace.deleteVariableById(this.variable_.getId());
      return;
    } else if (id == Blockly.NEW_BROADCAST_MESSAGE_ID) {
      thisField = this;
      updateField = function (varId) {
        if (varId) {
          thisField.setValue(varId);
        }
      };
      Blockly.Variables.createVariable(
        workspace,
        updateField,
        Blockly.BROADCAST_MESSAGE_VARIABLE_TYPE
      );
      return;
    } else if (id == Blockly.NEW_VARIABLE_OPTION_ID) {
      thisField = this;
      updateField = function (varId) {
        if (varId) {
          thisField.setValue(varId);
        }
      };
      Blockly.Variables.createVariable(
        workspace,
        updateField,
        this.newVariableType_ || ""
      );
      return;
    }

    // TODO (blockly #1529): Call any validation function, and allow it to override.
  }
  this.setValue(id);
};

/**
 * Overrides referencesVariables(), indicating this field refers to a variable.
 * @return {boolean} True.
 * @package
 * @override
 */
Blockly.FieldVariable.prototype.referencesVariables = function () {
  return true;
};

Blockly.Field.register("field_variable", Blockly.FieldVariable);
