import React, { useState } from 'react';
import { Award, ChevronRight, Globe, Instagram, X } from 'lucide-react';
import { PublicProfile } from '../types';

/** Card do jornalista (e o perfil completo ao tocar). Usado nas matérias do Feed e nos guias: um padrão só. */
export const AuthorCard: React.FC<{ author?: PublicProfile; category?: string; postAuthor?: string }> = ({ author, category, postAuthor }) => {
  const [showAuthorModal, setShowAuthorModal] = useState(false);
  const post = { category: category || '', author: postAuthor || '' };
  return (
    <>
      {/* AUTHOR MINI PROFILE (Matching mockup style card) */}
      {author && (
        <div 
          onClick={() => setShowAuthorModal(true)}
          className="flex items-center gap-4 mb-8 p-4 bg-slate-50 border border-slate-100 rounded-2xl cursor-pointer group hover:bg-slate-100 transition-colors"
        >
          <div className="relative shrink-0">
            <img 
              src={author.avatarUrl || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=120&q=80'} 
              referrerPolicy="no-referrer"
              className="w-12 h-12 rounded-full object-cover border-2 border-white shadow-sm"
              alt={post.author}
            />
            {author.isPrime && (
              <div className="absolute -bottom-1 -right-1 bg-amber-500 text-white rounded-full p-0.5 border border-white shadow-sm">
                <Award size={10} className="fill-current text-white" />
              </div>
            )}
          </div>
          <div className="flex-1 min-w-0">
            <h4 className="font-extrabold text-slate-800 text-sm leading-none flex items-center gap-1.5 mb-1">
              {author.name} {author.surname || ''}
              {author.isPrime && <span className="text-[9px] bg-amber-100 text-amber-700 font-bold px-1.5 py-0.5 rounded">PRIME</span>}
            </h4>
            <p className="text-xs text-slate-400 line-clamp-1">{author.bio || `Colunista e jornalista especialista na cobertura de ${post.category}.`}</p>
            <span className="text-[10px] text-red-500 font-bold flex items-center gap-0.5 mt-0.5">
              Ver perfil do jornalista <ChevronRight size={10} />
            </span>
          </div>
        </div>
      )}
      {/* AUTHOR/JOURNALIST FULL MODAL */}
      {showAuthorModal && author && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in">
          <div className="bg-white w-full max-w-sm rounded-[2.5rem] shadow-2xl overflow-hidden relative animate-in zoom-in-95 duration-300">
            
            {/* Header Art banner */}
            <div className="h-32 bg-gradient-to-br from-red-500 to-amber-400 relative overflow-hidden">
              <button 
                onClick={() => setShowAuthorModal(false)}
                className="absolute top-4 right-4 bg-black/25 text-white p-2 rounded-full hover:bg-black/40 transition-colors backdrop-blur-sm"
              >
                <X size={18} />
              </button>
            </div>

            {/* Content Profile Info */}
            <div className="px-6 pb-8 relative text-center">
              <div className="w-24 h-24 rounded-full border-[6px] border-white shadow-xl -mt-12 mb-3 mx-auto overflow-hidden bg-white">
                <img 
                  src={author.avatarUrl || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=120&q=80'} 
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover" 
                />
              </div>
              
              <div className="mb-6">
                <h2 className="text-xl font-black text-slate-800 flex items-center justify-center gap-1.5 mb-1 text-center">
                  {author.name} {author.surname || ''}
                  {author.isPrime && <Award size={18} className="text-amber-500 fill-amber-500" />}
                </h2>
                <p className="text-red-500 font-extrabold text-[10px] uppercase tracking-widest mb-3">
                  {author.profession || 'Colunista de Lagos GO'}
                </p>
                <p className="text-slate-500 text-xs sm:text-sm leading-relaxed italic px-2 font-light">
                  &ldquo;{author.bio || 'Compartilhando as melhores e mais seguras experiências escondidas na histórica Região dos Lagos.'}&rdquo;
                </p>
              </div>

              {/* Contacts info row */}
              <div className="flex gap-2 justify-center">
                {author.instagram && (
                  <a 
                    href={`https://instagram.com/${author.instagram.replace('@','')}`} 
                    target="_blank"
                    rel="noreferrer"
                    className="flex-1 flex items-center justify-center gap-1.5 bg-gradient-to-r from-purple-500 to-pink-500 text-white px-4 py-2.5 rounded-xl text-xs font-bold shadow-md hover:-translate-y-0.5 transition-all"
                  >
                    <Instagram size={14} /> Instagram
                  </a>
                )}
                {/* E-mail não é público (perfil público não expõe contato); mostra o site, se houver. */}
                {author.website && (
                <a 
                  href={author.website.startsWith('http') ? author.website : `https://${author.website}`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex-1 flex items-center justify-center gap-1.5 bg-slate-800 text-white px-4 py-2.5 rounded-xl text-xs font-bold shadow-md hover:bg-slate-900 hover:-translate-y-0.5 transition-all"
                >
                  <Globe size={14} /> Site
                </a>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
