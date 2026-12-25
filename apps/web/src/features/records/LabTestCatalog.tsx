import { labResultCatalog } from '../../../../../packages/shared/src/lab-result-catalog';
import { SearchPicker } from '../../ui/SearchPicker';

const options = labResultCatalog.map(({ name, category }) => ({
  value: name,
  label: name,
  category,
}));

export function LabTestCatalog({
  value,
  onSelect,
  emptyMessage = 'No matching tests. You can type a custom name in Lab marker.',
}: {
  value?: string;
  onSelect: (name: string) => void;
  emptyMessage?: string;
}) {
  return (
    <SearchPicker
      trigger="Browse tests"
      options={options}
      value={value}
      onSelect={onSelect}
      searchable
      searchLabel="Search lab tests"
      searchPlaceholder="Search by test or category"
      emptyMessage={emptyMessage}
      showCount
    />
  );
}
