import type { AgentToolResult } from '../../../../packages/shared/src/agent';

/** Per-turn, private server memory. Never persisted to shared retrieval or telemetry. */
export function createEvidenceContext() {
  return {
    medicalReferences: [] as Extract<AgentToolResult, { kind: 'medical-evidence' }>[],
    patientRecords: [] as {
      provenance:
        | 'patient_reported'
        | 'reviewed_extracted_record'
        | 'recorded_medication'
        | 'mixed_recorded_data';
      result: AgentToolResult;
    }[],
    calculations: [] as Extract<AgentToolResult, { kind: 'biomarker-trend' }>[],
    missingInformation: [] as string[],
    claimSupport: 'not_verified' as const,
    conflicts: 'not_assessed' as const,
    interpretation: 'model_generated_not_clinically_validated' as const,
  };
}
export function collectEvidence(
  evidence: ReturnType<typeof createEvidenceContext>,
  result: AgentToolResult,
) {
  // The global tool-call cap bounds this envelope; each read is separately paginated.
  if (result.kind === 'medical-evidence') {
    evidence.medicalReferences.push(result);
    evidence.missingInformation.push(...result.missingInformation);
  } else if (result.kind === 'biomarker-trend') {
    evidence.calculations.push(result);
    evidence.missingInformation.push(...result.missingInformation);
  } else if (result.kind === 'error' || result.kind === 'clarification') {
    evidence.missingInformation.push(result.code);
  } else if (result.kind !== 'medication-draft' && result.kind !== 'log') {
    const provenance =
      result.kind === 'profile' ||
      (result.kind === 'history' && result.category === 'logs')
        ? 'patient_reported'
        : result.kind === 'medical' && result.view === 'medications'
          ? 'recorded_medication'
          : 'mixed_recorded_data';
    evidence.patientRecords.push({ provenance, result });
    if ('records' in result && !result.records.length)
      evidence.missingInformation.push('No matching patient records');
    if (result.kind === 'labs' && !result.groups.length)
      evidence.missingInformation.push('No matching laboratory measurements');
  }
}
