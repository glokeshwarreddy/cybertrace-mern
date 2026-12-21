import { Counter } from '../models/Counter.js';

const getNextSequence = async (key) => {
  const counter = await Counter.findOneAndUpdate(
    { key },
    { $inc: { seq: 1 } },
    { new: true, upsert: true, setDefaultsOnInsert: true }
  );
  return counter.seq;
};

export const generateIncidentCode = async () => {
  const year = new Date().getUTCFullYear();
  const seq = await getNextSequence(`incident_${year}`);
  return `INC-${year}-${String(seq).padStart(4, '0')}`;
};

export const generateEvidenceCode = async () => {
  const year = new Date().getUTCFullYear();
  const seq = await getNextSequence(`evidence_${year}`);
  return `EVD-${year}-${String(seq).padStart(4, '0')}`;
};
