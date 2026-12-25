// Click through the real picker so browser tests cover user selection and form submission.
export async function pickerPanel(trigger) {
  const id = await trigger.getAttribute('aria-controls');
  if (!id) throw new Error('The picker must be open.');
  return trigger.page().locator(`[id=${JSON.stringify(id)}]`);
}

export async function choosePicker(trigger, value) {
  await trigger.click();
  const picker = await pickerPanel(trigger);
  const options = await picker.locator('[data-picker-value]').all();
  for (const option of options) {
    if ((await option.getAttribute('data-picker-value')) === value) {
      await option.click();
      return;
    }
  }
  throw new Error('Picker option unavailable: ' + value);
}
