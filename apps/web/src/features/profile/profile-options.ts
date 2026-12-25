import { ckdStages, profileGenders } from '../../../../../packages/shared/src';

const genderLabels = {
  woman: 'Woman',
  man: 'Man',
  'non-binary': 'Non-binary',
  another: 'Another gender',
  'prefer-not-to-say': 'Prefer not to say',
};

export const genderOptions = [
  { value: '', label: 'Select gender' },
  ...profileGenders.map((value) => ({ value, label: genderLabels[value] })),
];

export const ckdStageOptions = [
  { value: '', label: 'Select CKD stage' },
  ...ckdStages.map((value) => ({
    value,
    label:
      value === 'unsure'
        ? 'I don’t know'
        : value === 'none'
          ? 'No CKD diagnosis'
          : 'Stage ' + value,
  })),
];
