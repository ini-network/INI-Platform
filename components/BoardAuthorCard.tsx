"use client";
import { ContactProfile } from "@/components/ProfileModal";

// Small profile popup for the Board. A lighter version of ProfileModal,
// which stays as it is for the Directory.
interface Props {
    contact: ContactProfile;
    onClose: () => void;
    onSave: (id: string) => void;
}

export default function BoardAuthorCard({ contact, onClose, onSave }: Props) {
    return (
        // Clicking the dark background closes it
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4" onClick={onClose}>
            <div className="bg-white w-full max-w-sm rounded-2xl shadow-xl p-6 animate-in fade-in zoom-in-95 duration-200"
                 onClick={(e) => e.stopPropagation()}>

                <div className="flex items-start justify-between gap-4 mb-4">
                    <div>
                        <h3 className="text-lg font-bold text-slate-900">{contact.name}</h3>
                        <p className="text-sm text-slate-500">
                            {[contact.role_title, contact.campus].filter(Boolean).join(" · ")}
                        </p>
                    </div>
                    <button onClick={onClose} aria-label="Close" className="text-slate-400 hover:text-slate-700">✕</button>
                </div>

          {/* Each section only shows if the person filled it in */}
          <div className="space-y-4">
            {contact.notes && (
              <p className="text-sm text-slate-600 leading-relaxed">{contact.notes}</p>
            )}
            {contact.capabilities && (
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">Can help with</p>
                <p className="text-sm text-slate-700">{contact.capabilities}</p>
              </div>
            )}

            {contact.domains && contact.domains.length > 0 && (
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">Areas</p>
                <div className="flex flex-wrap gap-1">
                  {contact.domains.map((d) => (
                    <span key={d} className="text-[11px] font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded">{d}</span>
                  ))}
                </div>
              </div>
            )}

            {contact.affiliation && (
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">Affiliation</p>
                <p className="text-sm text-slate-700">{contact.affiliation}</p>
              </div>
            )}
          </div>

                <div className="flex gap-2 mt-6">
                    <button onClick={() => onSave(contact.id)}
                            className="flex-1 py-2 text-sm font-bold rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 transition-colors">
                        ⭐ Save
                    </button>
                    {contact.email_contact && (
                        <a href={`mailto:${contact.email_contact}`}
                           className="flex-1 py-2 text-sm font-bold rounded-lg bg-blue-600 text-white text-center hover:bg-blue-700 transition-colors">
                            ✉️ Email
                        </a>
                    )}
                </div>
            </div>
        </div>
    );
}