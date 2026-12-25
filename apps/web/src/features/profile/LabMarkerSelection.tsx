import { Check, Plus } from 'lucide-react';
import { markers } from '../../../../../packages/shared/src';
import { LabTestCatalog } from '../records/LabTestCatalog';
import '../../ui/stitch-care.css';

export function LabMarkerSelection({
  value,
  onChange,
}: {
  value: string[];
  onChange: (value: string[]) => void;
}) {
  const choices = [...new Set([...markers, ...value])];
  const isSelected = (name: string) =>
    value.some((marker) => marker.toLowerCase() === name.toLowerCase());

  function add(name: string) {
    if (!isSelected(name)) onChange([...value, name]);
  }

  return (
    <fieldset className="lab-marker-selection">
      <legend>Lab markers on Home</legend>
      <p className="text-sm">Choose which recent lab results appear on Home.</p>
      <div className="lab-marker-options">
        {choices.map((name) => {
          const checked = isSelected(name);
          const Icon = checked ? Check : Plus;
          return (
            <label className="lab-marker-choice" key={name}>
              <input
                type="checkbox"
                checked={checked}
                onChange={(event) => {
                  if (event.target.checked) add(name);
                  else
                    onChange(
                      value.filter(
                        (marker) => marker.toLowerCase() !== name.toLowerCase(),
                      ),
                    );
                }}
              />
              <span>{name}</span>
              <Icon size={15} aria-hidden="true" />
            </label>
          );
        })}
      </div>
      <output className="lab-marker-count">{value.length} selected</output>
      <LabTestCatalog onSelect={add} emptyMessage="No matching tests." />
    </fieldset>
  );
}
