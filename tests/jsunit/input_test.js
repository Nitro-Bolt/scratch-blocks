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
 * @fileoverview Tests for Blockly.Input
 */
"use strict";

test("appendField_simple", () => {
  const ws = new Blockly.Workspace();
  const block = new Blockly.Block(ws);
  const input = new Blockly.Input(Blockly.DUMMY_INPUT, "INPUT", block);
  const field1 = new Blockly.FieldLabel("#1");
  const field2 = new Blockly.FieldLabel("#2");

  // Preconditions
  assert.strictEqual(input.fieldRow.length, 0);

  // Actual Tests
  input.appendField(field1, "first");
  assert.strictEqual(input.fieldRow.length, 1);
  assert.strictEqual(input.fieldRow[0], field1);
  assert.strictEqual(input.fieldRow[0].name, "first");
  assert.strictEqual(field1.sourceBlock_, block);

  input.appendField(field2, "second");
  assert.strictEqual(input.fieldRow.length, 2);
  assert.strictEqual(input.fieldRow[1], field2);
  assert.strictEqual(input.fieldRow[1].name, "second");
  assert.strictEqual(field2.sourceBlock_, block);
});

test("appendField_string", () => {
  const ws = new Blockly.Workspace();
  const block = new Blockly.Block(ws);
  const input = new Blockly.Input(Blockly.DUMMY_INPUT, "INPUT", block);
  const labelText = "label";

  // Preconditions
  assert.strictEqual(input.fieldRow.length, 0);

  // Actual Tests
  input.appendField(labelText, "name");
  assert.strictEqual(input.fieldRow.length, 1);
  assert.strictEqual(input.fieldRow[0].constructor, Blockly.FieldLabel);
  assert.strictEqual(input.fieldRow[0].getValue(), labelText);
  assert.strictEqual(input.fieldRow[0].name, "name");
});

test("appendField_prefix", () => {
  const ws = new Blockly.Workspace();
  const block = new Blockly.Block(ws);
  const input = new Blockly.Input(Blockly.DUMMY_INPUT, "INPUT", block);
  const prefix = new Blockly.FieldLabel("prefix");
  const field = new Blockly.FieldLabel("field");
  field.prefixField = prefix;

  // Preconditions
  assert.strictEqual(input.fieldRow.length, 0);

  // Actual Tests
  input.appendField(field);
  assert.strictEqual(input.fieldRow.length, 2);
  assert.strictEqual(input.fieldRow[0], prefix);
  assert.strictEqual(input.fieldRow[1], field);
});

test("appendField_suffix", () => {
  const ws = new Blockly.Workspace();
  const block = new Blockly.Block(ws);
  const input = new Blockly.Input(Blockly.DUMMY_INPUT, "INPUT", block);
  const suffix = new Blockly.FieldLabel("suffix");
  const field = new Blockly.FieldLabel("field");
  field.suffixField = suffix;

  // Preconditions
  assert.strictEqual(input.fieldRow.length, 0);

  // Actual Tests
  input.appendField(field);
  assert.strictEqual(input.fieldRow.length, 2);
  assert.strictEqual(input.fieldRow[0], field);
  assert.strictEqual(input.fieldRow[1], suffix);
});

test("insertFieldAt_simple", () => {
  const ws = new Blockly.Workspace();
  const block = new Blockly.Block(ws);
  const input = new Blockly.Input(Blockly.DUMMY_INPUT, "INPUT", block);
  const before = new Blockly.FieldLabel("before");
  const after = new Blockly.FieldLabel("after");
  const between = new Blockly.FieldLabel("between");
  input.appendField(before);
  input.appendField(after);

  // Preconditions
  assert.strictEqual(input.fieldRow.length, 2);
  assert.strictEqual(input.fieldRow[0], before);
  assert.strictEqual(input.fieldRow[1], after);

  // Actual Tests
  input.insertFieldAt(1, between, "name");
  assert.strictEqual(input.fieldRow.length, 3);
  assert.strictEqual(input.fieldRow[0], before);
  assert.strictEqual(input.fieldRow[1], between);
  assert.strictEqual(input.fieldRow[1].name, "name");
  assert.strictEqual(input.fieldRow[2], after);
});

test("insertFieldAt_string", () => {
  const ws = new Blockly.Workspace();
  const block = new Blockly.Block(ws);
  const input = new Blockly.Input(Blockly.DUMMY_INPUT, "INPUT", block);
  const before = new Blockly.FieldLabel("before");
  const after = new Blockly.FieldLabel("after");
  const labelText = "label";
  input.appendField(before);
  input.appendField(after);

  // Preconditions
  assert.strictEqual(input.fieldRow.length, 2);
  assert.strictEqual(input.fieldRow[0], before);
  assert.strictEqual(input.fieldRow[1], after);

  // Actual Tests
  input.insertFieldAt(1, labelText, "name");
  assert.strictEqual(input.fieldRow.length, 3);
  assert.strictEqual(input.fieldRow[0], before);
  assert.strictEqual(input.fieldRow[1].constructor, Blockly.FieldLabel);
  assert.strictEqual(input.fieldRow[1].getValue(), labelText);
  assert.strictEqual(input.fieldRow[1].name, "name");
  assert.strictEqual(input.fieldRow[2], after);
});

test("insertFieldAt_prefix", () => {
  const ws = new Blockly.Workspace();
  const block = new Blockly.Block(ws);
  const input = new Blockly.Input(Blockly.DUMMY_INPUT, "INPUT", block);
  const before = new Blockly.FieldLabel("before");
  const after = new Blockly.FieldLabel("after");
  const prefix = new Blockly.FieldLabel("prefix");
  const between = new Blockly.FieldLabel("between");
  between.prefixField = prefix;
  input.appendField(before);
  input.appendField(after);

  // Preconditions
  assert.strictEqual(input.fieldRow.length, 2);
  assert.strictEqual(input.fieldRow[0], before);
  assert.strictEqual(input.fieldRow[1], after);

  // Actual Tests
  input.insertFieldAt(1, between);
  assert.strictEqual(input.fieldRow.length, 4);
  assert.strictEqual(input.fieldRow[0], before);
  assert.strictEqual(input.fieldRow[1], prefix);
  assert.strictEqual(input.fieldRow[2], between);
  assert.strictEqual(input.fieldRow[3], after);
});

test("insertFieldAt_prefix", () => {
  const ws = new Blockly.Workspace();
  const block = new Blockly.Block(ws);
  const input = new Blockly.Input(Blockly.DUMMY_INPUT, "INPUT", block);
  const before = new Blockly.FieldLabel("before");
  const after = new Blockly.FieldLabel("after");
  const suffix = new Blockly.FieldLabel("suffix");
  const between = new Blockly.FieldLabel("between");
  between.suffixField = suffix;
  input.appendField(before);
  input.appendField(after);

  // Preconditions
  assert.strictEqual(input.fieldRow.length, 2);
  assert.strictEqual(input.fieldRow[0], before);
  assert.strictEqual(input.fieldRow[1], after);

  // Actual Tests
  input.insertFieldAt(1, between);
  assert.strictEqual(input.fieldRow.length, 4);
  assert.strictEqual(input.fieldRow[0], before);
  assert.strictEqual(input.fieldRow[1], between);
  assert.strictEqual(input.fieldRow[2], suffix);
  assert.strictEqual(input.fieldRow[3], after);
});
