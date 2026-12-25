import { SearchPicker, SearchSelect } from '../../ui/SearchPicker';
import { useState, useEffect } from 'react';
import { Check, ExternalLink } from 'lucide-react';
import {
  biomarkerSuggestions,
  labUnits,
  knownMarker,
} from '../../../../../packages/shared/src';
import type { ExtractionDto } from '../../../../../packages/shared/src/reports';
import { card, button, field, primary } from './styles';

const markerOptions = [
  ...new Map(
    biomarkerSuggestions.map(({ name, category }) => [
      name,
      { value: name, label: name, category },
    ]),
  ).values(),
];

export function ReviewItem({
  item,
  busy,
  selected,
  select,
  source,
  onEditing,
  viewLab,
  save,
}: {
  item: ExtractionDto;
  busy: boolean;
  selected: boolean;
  select: (value: boolean) => void;
  source: () => void;
  onEditing: (dirty: boolean) => void;
  viewLab: () => void;
  save: (body: unknown) => Promise<void>;
}) {
  const value = item.effective;
  const suggestions = item.original.advisorySuggestions;
  const suggestedUnit = suggestions?.unit;
  const suggestedSpecimen = suggestions?.specimenType;
  const [marker, setMarker] = useState(value.biomarker || ''),
    [raw, setRaw] = useState(value.rawValue || ''),
    [unit, setUnit] = useState(value.originalUnit || ''),
    [date, setDate] = useState(value.measurementDate || ''),
    [specimen, setSpecimen] = useState(value.specimenType?.toLowerCase() || ''),
    [editSpecimen, setEditSpecimen] = useState(false);
  const supported = knownMarker(marker),
    units = supported ? labUnits[supported] : [],
    hasAvailableSuggestion =
      (!value.originalUnit && suggestions?.unit) ||
      (!value.specimenType && suggestions?.specimenType);
  const locked = !!item.confirmedLabResultId;
  const dirty =
    marker !== (value.biomarker || '') ||
    raw !== (value.rawValue || '') ||
    unit !== (value.originalUnit || '') ||
    date !== (value.measurementDate || '') ||
    specimen !== (value.specimenType?.toLowerCase() || '');
  useEffect(() => {
    onEditing(dirty);
  }, [dirty, onEditing]);
  function edit(update: () => void) {
    update();
    select(false);
  }
  return (
    <article
      className={card + ' bean-review-item'}
      data-testid="extraction-item"
      data-review-state={locked ? 'saved' : item.reviewStatus}
    >
      <div className="flex items-start justify-between gap-[10px]">
        <div>
          <h4 className="text-[length:var(--type-label)] font-medium">
            {value.biomarker ||
              item.original.originalMarkerName ||
              'Unrecognized measurement'}
          </h4>
          <span className="mt-[5px] block text-[length:var(--type-label)] text-[#8a9681]">
            {locked
              ? 'Saved to Records'
              : item.reviewStatus === 'pending'
                ? 'Needs review'
                : item.reviewStatus === 'rejected'
                  ? 'Left out'
                  : 'Approved'}
          </span>
        </div>
        {!locked && (
          <label className="flex items-center gap-[5px] text-[length:var(--type-label)]">
            <input
              className="size-[15px] accent-[#627f58]"
              type="checkbox"
              checked={selected}
              disabled={
                busy || dirty || !['accepted', 'corrected'].includes(item.reviewStatus)
              }
              onChange={(e) => select(e.target.checked)}
            />
            Include
          </label>
        )}
      </div>
      <p className="bean-lab-result-value">
        {value.rawValue ?? 'Unreadable'}{' '}
        <span>{value.originalUnit || 'No unit reported'}</span>
      </p>
      <p className="bean-lab-result-date">
        {value.measurementDate || 'Date needs checking'}
        {value.specimenType ? ' · ' + value.specimenType : ''}
      </p>
      <details className="bean-lab-source">
        <summary>Source details</summary>
        <div className="my-[12px] rounded-[8px] bg-[#f5f6ef] p-[10px] text-[length:var(--type-label)] leading-[1.8]">
          <b>Original extraction</b>
          <p>
            {item.original.originalMarkerName ||
              item.original.biomarker ||
              'Unreadable label'}{' '}
            · {item.original.rawValue ?? 'Value unreadable'}{' '}
            {item.original.originalUnit || '(no unit reported)'}
          </p>
          {item.original.testContext && (
            <p>
              Test: {item.original.testContext.name} · Specimen:{' '}
              {item.original.testContext.specimenType || 'Not stated'}
              {item.original.testContext.sourcePage
                ? ` · page ${item.original.testContext.sourcePage}`
                : ''}
            </p>
          )}
          {item.original.testContext?.sourceExcerpt && (
            <blockquote className="text-[#8a9681]">
              {item.original.testContext.sourceExcerpt}
            </blockquote>
          )}
          <p>Reference: {item.original.referenceRange || 'Not printed / unreadable'}</p>
          <p>
            Date: {item.original.measurementDate || 'Missing'} · Specimen:{' '}
            {item.original.specimenType || 'Missing'}
          </p>
          {item.original.sourceExcerpt && (
            <blockquote className="mt-[6px] break-words text-[#8a9681]">
              “{item.original.sourceExcerpt}”
            </blockquote>
          )}
          <button className={button + ' mt-[8px]'} onClick={source}>
            View source page {item.original.sourcePage ?? 'unknown'}
          </button>
        </div>
      </details>
      {item.warnings
        .filter((warning) => warning.blocking)
        .map((warning) => (
          <p key={warning.code} className="bean-review-blocker" role="alert">
            {warning.message}
          </p>
        ))}
      {!!item.warnings.filter((warning) => !warning.blocking).length && (
        <details className="bean-review-warning">
          <summary>
            {item.warnings.filter((warning) => !warning.blocking).length}{' '}
            {item.warnings.filter((warning) => !warning.blocking).length === 1
              ? 'detail'
              : 'details'}{' '}
            to check
          </summary>
          {item.warnings
            .filter((warning) => !warning.blocking)
            .map((warning) => (
              <p key={warning.code}>{warning.message}</p>
            ))}
        </details>
      )}
      {!locked && (
        <fieldset disabled={busy} className="mt-[12px] space-y-[12px] border-0 p-0">
          <details
            className="bean-lab-edit"
            open={item.warnings.some((w) => w.blocking) ? true : undefined}
          >
            <summary>Edit result</summary>
            <label className="block text-[length:var(--type-label)]">
              Biomarker
              <input
                className={field}
                value={marker}
                maxLength={120}
                onChange={(e) => edit(() => setMarker(e.target.value))}
                placeholder="Enter biomarker name"
              />
            </label>
            <SearchPicker
              trigger="Choose biomarker"
              options={markerOptions}
              value={marker}
              onSelect={(name) => edit(() => setMarker(name))}
            />
            <div className="grid min-w-0 grid-cols-2 gap-[10px]">
              <label className="block min-w-0 text-[length:var(--type-label)]">
                Exact numeric value
                <input
                  className={field}
                  inputMode="decimal"
                  value={raw}
                  onChange={(e) => edit(() => setRaw(e.target.value))}
                />
              </label>
              <div className="block min-w-0 text-[length:var(--type-label)]">
                <label className="block">
                  Original unit
                  <input
                    className={field}
                    value={unit}
                    maxLength={40}
                    onChange={(e) => edit(() => setUnit(e.target.value))}
                    placeholder="No unit reported (leave blank)"
                  />
                </label>
                {units.length > 0 && (
                  <SearchPicker
                    trigger="Choose unit"
                    value={unit}
                    options={units.map((unit) => ({ value: unit, label: unit }))}
                    onSelect={(unit) => edit(() => setUnit(unit))}
                  />
                )}
                {!unit && suggestedUnit && (
                  <button
                    type="button"
                    className={button + ' mt-[6px]'}
                    onClick={() => edit(() => setUnit(suggestedUnit))}
                  >
                    Use AI suggestion: {suggestedUnit}
                  </button>
                )}
              </div>
            </div>
            <label className="block text-[length:var(--type-label)]">
              Measurement / specimen collection date
              <input
                className={field}
                type="date"
                value={/^\d{4}-\d{2}-\d{2}/.test(date) ? date.slice(0, 10) : ''}
                onChange={(e) => edit(() => setDate(e.target.value))}
              />
            </label>
            {item.original.testContext && specimen && !editSpecimen ? (
              <div className="text-[length:var(--type-label)] text-[#8a9681]">
                Specimen: {specimen} ·{' '}
                {specimen === item.original.testContext.specimenType?.toLowerCase() &&
                !item.original.rowSpecimenType
                  ? `from ${item.original.testContext.name}`
                  : 'result-specific specimen'}
                <button
                  className={button + ' ml-[8px]'}
                  onClick={() => setEditSpecimen(true)}
                >
                  Edit specimen
                </button>
              </div>
            ) : (
              <>
                {' '}
                <div>
                  <div className="block text-[length:var(--type-label)]">
                    Specimen
                    <SearchSelect
                      label="Specimen"
                      value={specimen}
                      onChange={(value) => edit(() => setSpecimen(value))}
                      options={[
                        { value: '', label: 'Confirm specimen' },
                        'serum',
                        'plasma',
                        'blood',
                        'whole blood',
                        'urine',
                      ]}
                    />
                  </div>
                  {!specimen && suggestedSpecimen && (
                    <button
                      type="button"
                      className={button + ' mt-[6px]'}
                      onClick={() => edit(() => setSpecimen(suggestedSpecimen))}
                    >
                      Use AI suggestion: {suggestedSpecimen}
                    </button>
                  )}
                </div>
              </>
            )}
            {hasAvailableSuggestion && (
              <p className="text-[length:var(--type-label)] text-[#947b58]">
                AI suggestions are general guidance, not values reported by the lab. Check
                the original before applying them.
              </p>
            )}
            {dirty && (
              <p className="text-[length:var(--type-label)] text-[#947b58]">
                Approve your changes below when they match the original.
              </p>
            )}
          </details>
          <div className="flex flex-wrap gap-[7px]">
            {dirty && (
              <button
                className={button}
                onClick={() =>
                  void save({
                    revision: item.revision,
                    reviewStatus: 'pending',
                    corrections: {
                      biomarker: marker || null,
                      rawValue: raw || null,
                      numericValue:
                        raw.trim() && Number.isFinite(Number(raw)) ? Number(raw) : null,
                      originalUnit: unit.trim() || null,
                      measurementDate: date || null,
                      specimenType: specimen || null,
                    },
                  })
                }
              >
                Save corrections
              </button>
            )}
            <button
              className={primary}
              disabled={
                !dirty &&
                (item.warnings.some((w) => w.blocking) ||
                  ['accepted', 'corrected'].includes(item.reviewStatus))
              }
              onClick={() =>
                void save({
                  revision: item.revision,
                  reviewStatus: 'accepted',
                  ...(dirty
                    ? {
                        corrections: {
                          biomarker: marker || null,
                          rawValue: raw || null,
                          numericValue:
                            raw.trim() && Number.isFinite(Number(raw))
                              ? Number(raw)
                              : null,
                          originalUnit: unit.trim() || null,
                          measurementDate: date || null,
                          specimenType: specimen || null,
                        },
                      }
                    : {}),
                })
              }
            >
              <Check size={13} />
              {dirty
                ? 'Save & approve'
                : ['accepted', 'corrected'].includes(item.reviewStatus)
                  ? 'Approved'
                  : 'Approve result'}
            </button>
            <button
              className={button + ' text-[#aa786b]'}
              onClick={() =>
                void save({ revision: item.revision, reviewStatus: 'rejected' })
              }
            >
              Leave out
            </button>
          </div>
        </fieldset>
      )}
      {locked && (
        <div className="mt-[12px] rounded-[8px] bg-[#edf2e9] p-[10px] text-[length:var(--type-label)] leading-[1.8]">
          <b>
            {item.corrected ? 'Confirmed with your corrections' : 'Confirmed measurement'}
          </b>
          <p>
            {value.rawValue} {value.originalUnit || '(no unit)'} · {value.measurementDate}
          </p>
          <p className="text-[length:var(--type-label)] text-[#8a9681]">
            The saved laboratory record shows any later edits.
          </p>
        </div>
      )}
      {locked && (
        <button className={button + ' mt-[10px]'} onClick={viewLab}>
          <ExternalLink size={14} />
          View saved laboratory record
        </button>
      )}
    </article>
  );
}
