import mongoose from 'mongoose';

const noteSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true }, // UUID from client
    userId: { type: String, required: true },
    deviceId: { type: String, required: true },

    title: { type: String, default: '' },
    body: { type: String, default: '' }, // ✅ stored as stringified JSON
    plain: { type: String, default: '' },

    deleted: { type: Boolean, default: false }, // ✅ soft delete tombstone
    updatedAt: { type: Number, required: true }, // LWW timestamp
  },
  { timestamps: true }
);

const Note = mongoose.model('Note', noteSchema);

export default Note;
