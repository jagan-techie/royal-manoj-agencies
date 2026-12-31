import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Building2,
  Users,
  Images,
  Wrench,
  CalendarClock,
  Upload,
  Plus,
  Trash2,
  Eye,
  EyeOff,
  Star,
  ExternalLink,
  RefreshCw,
  Edit3,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import type {
  BusinessProfile,
  TeamMember,
  BusinessGalleryItem,
  BusinessCapability,
  BusinessMilestone,
} from './aboutTypes';

type SubTab = 'profile' | 'team' | 'gallery' | 'capabilities' | 'timeline';

const CAP_ICONS = [
  'Building2', 'Store', 'Truck', 'Container', 'Cpu', 'Cog',
  'Disc', 'Layers', 'Zap', 'Wrench', 'PackageCheck', 'Package',
  'SearchCheck', 'Headphones', 'ShieldCheck',
];

async function uploadSingleImage(file: File): Promise<string> {
  const fd = new FormData();
  fd.append('image', file);
  const res = await apiRequest<{ image: { url: string } }>('/uploads/image', {
    method: 'POST',
    body: fd,
  });
  return res.image.url;
}

async function uploadManyImages(files: FileList): Promise<{ url: string; originalName: string }[]> {
  const fd = new FormData();
  Array.from(files).slice(0, 10).forEach((f) => fd.append('images', f));
  const res = await apiRequest<{ images: { url: string; originalName: string }[] }>('/uploads/images', {
    method: 'POST',
    body: fd,
  });
  return res.images || [];
}

export function AboutAdminPanel() {
  const { showToast } = useToast();
  const [subTab, setSubTab] = useState<SubTab>('profile');
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [profile, setProfile] = useState<BusinessProfile | null>(null);
  const [team, setTeam] = useState<TeamMember[]>([]);
  const [gallery, setGallery] = useState<BusinessGalleryItem[]>([]);
  const [capabilities, setCapabilities] = useState<BusinessCapability[]>([]);
  const [milestones, setMilestones] = useState<BusinessMilestone[]>([]);

  // Text helpers for array editing
  const [coreValuesText, setCoreValuesText] = useState('');
  const [activitiesText, setActivitiesText] = useState('');
  const [segmentsText, setSegmentsText] = useState('');

  // Team Form
  const [editingTeamId, setEditingTeamId] = useState<string | null>(null);
  const [teamForm, setTeamForm] = useState({
    fullName: '',
    designation: '',
    department: '',
    experience: '',
    bio: '',
    responsibilitiesText: '',
    imageUrl: '',
    sortOrder: 0,
    isVisible: true,
  });

  // Gallery Form
  const [galleryCategory, setGalleryCategory] = useState('Shop Exterior');
  const [galleryForm, setGalleryForm] = useState({
    title: '',
    description: '',
    isFeatured: false,
    sortOrder: 0,
  });

  // Capability Form
  const [editingCapId, setEditingCapId] = useState<string | null>(null);
  const [capForm, setCapForm] = useState({
    title: '',
    description: '',
    icon: 'Wrench',
    imageUrl: '',
    catalogLink: '/catalog',
    sortOrder: 0,
    isVisible: true,
  });

  // Milestone Form
  const [editingMsId, setEditingMsId] = useState<string | null>(null);
  const [msForm, setMsForm] = useState({
    year: '',
    title: '',
    description: '',
    imageUrl: '',
    sortOrder: 0,
    isVisible: true,
  });

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{
        profile: BusinessProfile;
        team: TeamMember[];
        gallery: BusinessGalleryItem[];
        capabilities: BusinessCapability[];
        milestones: BusinessMilestone[];
      }>('/about/admin/all');
      setProfile(res.profile);
      setCoreValuesText((res.profile.coreValues || []).join(', '));
      setActivitiesText((res.profile.mainActivities || []).join('\n'));
      setSegmentsText((res.profile.customerSegments || []).join(', '));
      setTeam(res.team || []);
      setGallery(res.gallery || []);
      setCapabilities(res.capabilities || []);
      setMilestones(res.milestones || []);
    } catch (err) {
      showToast((err as Error).message, 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    try {
      const payload = {
        ...profile,
        coreValues: coreValuesText.split(',').map((s) => s.trim()).filter(Boolean),
        mainActivities: activitiesText.split('\n').map((s) => s.trim()).filter(Boolean),
        customerSegments: segmentsText.split(',').map((s) => s.trim()).filter(Boolean),
        establishedYear: profile.establishedYear ? Number(profile.establishedYear) : null,
      };
      await apiRequest('/about/profile', {
        method: 'PUT',
        body: payload as unknown as BodyInit,
      });
      showToast('About Us profile & settings published!', 'success');
      loadAll();
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  const handleSaveTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        fullName: teamForm.fullName,
        designation: teamForm.designation,
        department: teamForm.department,
        experience: teamForm.experience,
        bio: teamForm.bio,
        imageUrl: teamForm.imageUrl,
        sortOrder: Number(teamForm.sortOrder) || 0,
        isVisible: teamForm.isVisible,
        responsibilities: teamForm.responsibilitiesText
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
      };
      if (editingTeamId) {
        await apiRequest(`/about/team/${editingTeamId}`, {
          method: 'PUT',
          body: payload as unknown as BodyInit,
        });
        showToast('Team member updated!', 'success');
      } else {
        await apiRequest('/about/team', {
          method: 'POST',
          body: payload as unknown as BodyInit,
        });
        showToast('Team member added!', 'success');
      }
      setEditingTeamId(null);
      setTeamForm({
        fullName: '', designation: '', department: '', experience: '',
        bio: '', responsibilitiesText: '', imageUrl: '', sortOrder: 0, isVisible: true,
      });
      loadAll();
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  const handleMultiGalleryUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    try {
      const uploaded = await uploadManyImages(files);
      const items = uploaded.map((u, idx) => ({
        title:
          files.length === 1 && galleryForm.title.trim()
            ? galleryForm.title.trim()
            : u.originalName.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').slice(0, 120),
        description: galleryForm.description,
        category: galleryCategory,
        imageUrl: u.url,
        imageAlt: `${galleryCategory} — ${u.originalName}`,
        isFeatured: galleryForm.isFeatured && idx === 0,
        sortOrder: Number(galleryForm.sortOrder) + idx,
        isVisible: true,
      }));
      await apiRequest('/about/gallery/bulk', {
        method: 'POST',
        body: { items } as unknown as BodyInit,
      });
      setGalleryForm({ title: '', description: '', isFeatured: false, sortOrder: 0 });
      showToast(`Uploaded ${items.length} gallery photo(s)!`, 'success');
      loadAll();
    } catch (err) {
      showToast((err as Error).message, 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleSaveCapability = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = { ...capForm, sortOrder: Number(capForm.sortOrder) || 0 };
      if (editingCapId) {
        await apiRequest(`/about/capabilities/${editingCapId}`, {
          method: 'PUT',
          body: payload as unknown as BodyInit,
        });
        showToast('Capability updated!', 'success');
      } else {
        await apiRequest('/about/capabilities', {
          method: 'POST',
          body: payload as unknown as BodyInit,
        });
        showToast('Capability added!', 'success');
      }
      setEditingCapId(null);
      setCapForm({
        title: '', description: '', icon: 'Wrench', imageUrl: '',
        catalogLink: '/catalog', sortOrder: 0, isVisible: true,
      });
      loadAll();
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  const handleSaveMilestone = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = { ...msForm, sortOrder: Number(msForm.sortOrder) || 0 };
      if (editingMsId) {
        await apiRequest(`/about/milestones/${editingMsId}`, {
          method: 'PUT',
          body: payload as unknown as BodyInit,
        });
        showToast('Milestone updated!', 'success');
      } else {
        await apiRequest('/about/milestones', {
          method: 'POST',
          body: payload as unknown as BodyInit,
        });
        showToast('Milestone added!', 'success');
      }
      setEditingMsId(null);
      setMsForm({ year: '', title: '', description: '', imageUrl: '', sortOrder: 0, isVisible: true });
      loadAll();
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="glass-panel flex flex-wrap items-center justify-between gap-4 rounded-2xl p-5">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-[#F8B17C] to-[#DF7D3B] text-[#060B16]">
            <Building2 className="h-6 w-6" />
          </div>
          <div>
            <h2 className="font-display text-xl font-bold text-white">About Us Management</h2>
            <p className="text-xs text-[#96A5BD]">
              Manage Company Profile, Team, Infrastructure Gallery, Capabilities, Timeline &amp; SEO
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/about" target="_blank" className="btn-secondary py-1.5 text-xs">
            <ExternalLink className="h-3.5 w-3.5" /> Preview /about
          </Link>
          <button
            type="button"
            onClick={loadAll}
            disabled={loading}
            className="btn-secondary py-1.5 text-xs"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
        </div>
      </div>

      {/* Sub-navigation */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {(
          [
            { id: 'profile', label: 'Profile & Settings', icon: Building2 },
            { id: 'team', label: `Team (${team.length})`, icon: Users },
            { id: 'gallery', label: `Infrastructure Gallery (${gallery.length})`, icon: Images },
            { id: 'capabilities', label: `Capabilities (${capabilities.length})`, icon: Wrench },
            { id: 'timeline', label: `Timeline (${milestones.length})`, icon: CalendarClock },
          ] as { id: SubTab; label: string; icon: React.ComponentType<{ className?: string }> }[]
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id)}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-all ${
              subTab === t.id
                ? 'border-[#F49B5A] bg-[#F49B5A]/20 text-[#FCD0AD]'
                : 'border-white/10 bg-[#0E172B] text-[#96A5BD] hover:text-white'
            }`}
          >
            <t.icon className="h-3.5 w-3.5" /> {t.label}
          </button>
        ))}
      </div>

      {/* A. COMPANY PROFILE & PAGE SETTINGS */}
      {subTab === 'profile' && profile && (
        <form onSubmit={handleSaveProfile} className="space-y-6">
          <div className="glass-panel space-y-4 rounded-2xl p-6">
            <h3 className="font-display text-lg font-bold text-white">Hero &amp; Page Settings</h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label-field">Hero Eyebrow</label>
                <input
                  value={profile.heroEyebrow}
                  onChange={(e) => setProfile({ ...profile, heroEyebrow: e.target.value })}
                  className="input-field text-sm"
                />
              </div>
              <div>
                <label className="label-field">Hero Headline</label>
                <input
                  value={profile.heroHeadline}
                  onChange={(e) => setProfile({ ...profile, heroHeadline: e.target.value })}
                  className="input-field text-sm"
                />
              </div>
            </div>
            <div>
              <label className="label-field">Hero Subtitle</label>
              <textarea
                rows={2}
                value={profile.heroSubtitle}
                onChange={(e) => setProfile({ ...profile, heroSubtitle: e.target.value })}
                className="input-field text-sm"
              />
            </div>
            <div className="rounded-xl border border-white/10 bg-[#0A1326] p-4">
              <label className="label-field">Authentic Business Hero Photograph</label>
              <div className="flex flex-wrap items-center gap-3">
                {profile.heroImageUrl && (
                  <img
                    src={profile.heroImageUrl}
                    alt="Hero"
                    className="h-16 w-24 rounded-lg border border-white/15 object-cover"
                  />
                )}
                <label className="btn-secondary cursor-pointer py-2 text-xs">
                  <Upload className="h-3.5 w-3.5" />
                  {uploading ? 'Uploading...' : 'Upload Hero Photo'}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      setUploading(true);
                      try {
                        const url = await uploadSingleImage(f);
                        setProfile({ ...profile, heroImageUrl: url });
                        showToast('Hero photo uploaded — save profile to publish.', 'info');
                      } catch (err) {
                        showToast((err as Error).message, 'error');
                      } finally {
                        setUploading(false);
                      }
                    }}
                  />
                </label>
                {profile.heroImageUrl && (
                  <button
                    type="button"
                    onClick={() => setProfile({ ...profile, heroImageUrl: '' })}
                    className="text-xs text-red-400 hover:underline"
                  >
                    Remove photo
                  </button>
                )}
              </div>
            </div>
            <div className="flex flex-wrap gap-5 text-xs text-[#CCD5E3]">
              <label className="inline-flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={profile.showWholesaleBadge}
                  onChange={(e) => setProfile({ ...profile, showWholesaleBadge: e.target.checked })}
                />
                Show Wholesale Badge
              </label>
              <label className="inline-flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={profile.showRetailBadge}
                  onChange={(e) => setProfile({ ...profile, showRetailBadge: e.target.checked })}
                />
                Show Retail Badge
              </label>
            </div>
          </div>

          <div className="glass-panel space-y-4 rounded-2xl p-6">
            <h3 className="font-display text-lg font-bold text-white">Company Overview</h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label-field">Business Name</label>
                <input
                  value={profile.businessName}
                  onChange={(e) => setProfile({ ...profile, businessName: e.target.value })}
                  className="input-field text-sm"
                />
              </div>
              <div>
                <label className="label-field">Established Year (leave blank to hide)</label>
                <input
                  type="number"
                  min={1900}
                  max={2100}
                  value={profile.establishedYear ?? ''}
                  onChange={(e) =>
                    setProfile({
                      ...profile,
                      establishedYear: e.target.value ? Number(e.target.value) : null,
                    })
                  }
                  className="input-field text-sm"
                />
              </div>
            </div>
            <div>
              <label className="label-field">Company Introduction</label>
              <textarea
                rows={3}
                value={profile.introduction}
                onChange={(e) => setProfile({ ...profile, introduction: e.target.value })}
                className="input-field text-sm"
              />
            </div>
            <div>
              <label className="label-field">Business Background / History (only verified facts)</label>
              <textarea
                rows={3}
                value={profile.history}
                onChange={(e) => setProfile({ ...profile, history: e.target.value })}
                className="input-field text-sm"
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label-field">Vision</label>
                <textarea
                  rows={2}
                  value={profile.vision}
                  onChange={(e) => setProfile({ ...profile, vision: e.target.value })}
                  className="input-field text-sm"
                />
              </div>
              <div>
                <label className="label-field">Mission</label>
                <textarea
                  rows={2}
                  value={profile.mission}
                  onChange={(e) => setProfile({ ...profile, mission: e.target.value })}
                  className="input-field text-sm"
                />
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label-field">Core Values (comma-separated)</label>
                <input
                  value={coreValuesText}
                  onChange={(e) => setCoreValuesText(e.target.value)}
                  className="input-field text-sm"
                />
              </div>
              <div>
                <label className="label-field">Customer Segments (comma-separated)</label>
                <input
                  value={segmentsText}
                  onChange={(e) => setSegmentsText(e.target.value)}
                  className="input-field text-sm"
                />
              </div>
            </div>
            <div>
              <label className="label-field">Main Business Activities (one per line)</label>
              <textarea
                rows={3}
                value={activitiesText}
                onChange={(e) => setActivitiesText(e.target.value)}
                className="input-field text-sm"
              />
            </div>
            <div>
              <label className="label-field">Business Experience Summary (optional)</label>
              <textarea
                rows={2}
                value={profile.experienceSummary}
                onChange={(e) => setProfile({ ...profile, experienceSummary: e.target.value })}
                className="input-field text-sm"
              />
            </div>
          </div>

          {/* Section Visibility + Verified Highlights + SEO */}
          <div className="glass-panel space-y-4 rounded-2xl p-6">
            <h3 className="font-display text-lg font-bold text-white">Verified Business Highlights</h3>
            <p className="text-xs text-[#96A5BD]">
              Enter a numeric value only for verified facts (animated counter). Leave numeric blank for text-only labels.
            </p>
            <div className="space-y-2.5">
              {(profile.highlights || []).map((h, i) => (
                <div key={i} className="grid gap-2 rounded-xl border border-white/10 bg-[#0A1326] p-3 sm:grid-cols-12">
                  <input
                    placeholder="Label"
                    value={h.label}
                    onChange={(e) => {
                      const next = [...profile.highlights];
                      next[i] = { ...h, label: e.target.value };
                      setProfile({ ...profile, highlights: next });
                    }}
                    className="input-field text-xs sm:col-span-4"
                  />
                  <input
                    placeholder="Text value (e.g. Wholesale)"
                    value={h.value}
                    onChange={(e) => {
                      const next = [...profile.highlights];
                      next[i] = { ...h, value: e.target.value };
                      setProfile({ ...profile, highlights: next });
                    }}
                    className="input-field text-xs sm:col-span-3"
                  />
                  <input
                    type="number"
                    placeholder="Number (optional)"
                    value={h.numericValue ?? ''}
                    onChange={(e) => {
                      const next = [...profile.highlights];
                      next[i] = { ...h, numericValue: e.target.value ? Number(e.target.value) : null };
                      setProfile({ ...profile, highlights: next });
                    }}
                    className="input-field text-xs sm:col-span-2"
                  />
                  <input
                    placeholder="Suffix (+)"
                    value={h.suffix || ''}
                    onChange={(e) => {
                      const next = [...profile.highlights];
                      next[i] = { ...h, suffix: e.target.value };
                      setProfile({ ...profile, highlights: next });
                    }}
                    className="input-field text-xs sm:col-span-2"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setProfile({
                        ...profile,
                        highlights: profile.highlights.filter((_, idx) => idx !== i),
                      })
                    }
                    className="rounded-lg border border-red-500/30 text-red-400 sm:col-span-1"
                    aria-label="Remove highlight"
                  >
                    <Trash2 className="mx-auto h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() =>
                  setProfile({
                    ...profile,
                    highlights: [
                      ...(profile.highlights || []),
                      { label: '', value: '', numericValue: null, suffix: '', isVisible: true },
                    ],
                  })
                }
                className="btn-secondary py-1.5 text-xs"
              >
                <Plus className="h-3.5 w-3.5" /> Add Highlight Metric
              </button>
            </div>

            <div className="border-t border-white/10 pt-4">
              <h4 className="mb-3 text-xs font-semibold uppercase tracking-wider text-[#F8B17C]">
                Visible Page Sections
              </h4>
              <div className="grid gap-2 text-xs text-[#CCD5E3] sm:grid-cols-4">
                {(Object.keys(profile.sections) as (keyof BusinessProfile['sections'])[]).map((k) => (
                  <label key={k} className="inline-flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={profile.sections[k]}
                      onChange={(e) =>
                        setProfile({
                          ...profile,
                          sections: { ...profile.sections, [k]: e.target.checked },
                        })
                      }
                    />
                    {k.replace(/^show/, '')}
                  </label>
                ))}
              </div>
            </div>

            <div className="grid gap-4 border-t border-white/10 pt-4 sm:grid-cols-2">
              <div>
                <label className="label-field">SEO Meta Title</label>
                <input
                  value={profile.metaTitle}
                  onChange={(e) => setProfile({ ...profile, metaTitle: e.target.value })}
                  className="input-field text-xs"
                />
              </div>
              <div>
                <label className="label-field">SEO Meta Description</label>
                <input
                  value={profile.metaDescription}
                  onChange={(e) => setProfile({ ...profile, metaDescription: e.target.value })}
                  className="input-field text-xs"
                />
              </div>
            </div>
          </div>

          <button type="submit" className="btn-primary">
            Save &amp; Publish About Us Profile
          </button>
        </form>
      )}

      {/* B. TEAM MANAGEMENT */}
      {subTab === 'team' && (
        <div className="space-y-6">
          <form onSubmit={handleSaveTeam} className="glass-panel space-y-4 rounded-2xl p-6">
            <h3 className="font-display text-lg font-bold text-white">
              {editingTeamId ? 'Edit Team Member' : 'Add Team Member'}
            </h3>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <input
                required
                placeholder="Full Name *"
                value={teamForm.fullName}
                onChange={(e) => setTeamForm({ ...teamForm, fullName: e.target.value })}
                className="input-field text-sm"
              />
              <input
                required
                placeholder="Designation *"
                value={teamForm.designation}
                onChange={(e) => setTeamForm({ ...teamForm, designation: e.target.value })}
                className="input-field text-sm"
              />
              <input
                placeholder="Department"
                value={teamForm.department}
                onChange={(e) => setTeamForm({ ...teamForm, department: e.target.value })}
                className="input-field text-sm"
              />
              <input
                placeholder="Experience (optional)"
                value={teamForm.experience}
                onChange={(e) => setTeamForm({ ...teamForm, experience: e.target.value })}
                className="input-field text-sm"
              />
            </div>
            <textarea
              rows={2}
              placeholder="Short biography"
              value={teamForm.bio}
              onChange={(e) => setTeamForm({ ...teamForm, bio: e.target.value })}
              className="input-field text-sm"
            />
            <textarea
              rows={2}
              placeholder="Responsibilities (one per line)"
              value={teamForm.responsibilitiesText}
              onChange={(e) => setTeamForm({ ...teamForm, responsibilitiesText: e.target.value })}
              className="input-field text-sm"
            />
            <div className="flex flex-wrap items-center gap-3">
              {teamForm.imageUrl && (
                <img src={teamForm.imageUrl} alt="Portrait" className="h-14 w-12 rounded-lg object-cover" />
              )}
              <label className="btn-secondary cursor-pointer py-2 text-xs">
                <Upload className="h-3.5 w-3.5" />
                {uploading ? 'Uploading...' : 'Upload Portrait Photo'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    setUploading(true);
                    try {
                      const url = await uploadSingleImage(f);
                      setTeamForm({ ...teamForm, imageUrl: url });
                    } catch (err) {
                      showToast((err as Error).message, 'error');
                    } finally {
                      setUploading(false);
                    }
                  }}
                />
              </label>
              <input
                type="number"
                placeholder="Order"
                value={teamForm.sortOrder}
                onChange={(e) => setTeamForm({ ...teamForm, sortOrder: Number(e.target.value) })}
                className="input-field w-24 text-xs"
              />
              <button type="submit" className="btn-primary py-2 text-xs">
                {editingTeamId ? 'Update Member' : 'Add Member'}
              </button>
              {editingTeamId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingTeamId(null);
                    setTeamForm({
                      fullName: '', designation: '', department: '', experience: '',
                      bio: '', responsibilitiesText: '', imageUrl: '', sortOrder: 0, isVisible: true,
                    });
                  }}
                  className="btn-secondary py-2 text-xs"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {team.map((m) => (
              <div key={m._id} className="card-surface flex gap-3 rounded-2xl p-4">
                {m.imageUrl && (
                  <img src={m.imageUrl} alt={m.fullName} className="h-16 w-14 shrink-0 rounded-lg object-cover object-top" />
                )}
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold text-white">{m.fullName}</div>
                  <div className="text-xs text-[#F8B17C]">{m.designation}</div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingTeamId(m._id);
                        setTeamForm({
                          fullName: m.fullName,
                          designation: m.designation,
                          department: m.department,
                          experience: m.experience,
                          bio: m.bio,
                          responsibilitiesText: (m.responsibilities || []).join('\n'),
                          imageUrl: m.imageUrl,
                          sortOrder: m.sortOrder,
                          isVisible: m.isVisible,
                        });
                      }}
                      className="rounded border border-white/15 px-2 py-1 text-[10px] text-white"
                    >
                      <Edit3 className="inline h-3 w-3" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await apiRequest(`/about/team/${m._id}`, {
                          method: 'PUT',
                          body: { isVisible: !m.isVisible } as unknown as BodyInit,
                        });
                        loadAll();
                      }}
                      className="rounded border border-white/15 px-2 py-1 text-[10px] text-[#CCD5E3]"
                    >
                      {m.isVisible ? <Eye className="inline h-3 w-3" /> : <EyeOff className="inline h-3 w-3" />}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await apiRequest(`/about/team/${m._id}`, { method: 'DELETE' });
                        loadAll();
                      }}
                      className="rounded border border-red-500/30 px-2 py-1 text-[10px] text-red-400"
                    >
                      <Trash2 className="inline h-3 w-3" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* C. INFRASTRUCTURE GALLERY */}
      {subTab === 'gallery' && (
        <div className="space-y-6">
          <div className="glass-panel space-y-4 rounded-2xl p-6">
            <h3 className="font-display text-lg font-bold text-white">
              Upload Infrastructure Photographs (Up to 10 at once)
            </h3>
            <div className="grid gap-3 sm:grid-cols-3">
              <select
                value={galleryCategory}
                onChange={(e) => setGalleryCategory(e.target.value)}
                className="input-field text-sm"
              >
                {(profile?.galleryCategories || [
                  'Shop Exterior', 'Shop Interior', 'Warehouse Exterior', 'Warehouse Interior',
                  'Storage Shelves', 'Spare Parts Inventory', 'Product Collections',
                  'Packaging & Dispatch', 'Daily Operations', 'Team at Work',
                ]).map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              <input
                placeholder="Title (optional for batch)"
                value={galleryForm.title}
                onChange={(e) => setGalleryForm({ ...galleryForm, title: e.target.value })}
                className="input-field text-sm"
              />
              <input
                placeholder="Short description (optional)"
                value={galleryForm.description}
                onChange={(e) => setGalleryForm({ ...galleryForm, description: e.target.value })}
                className="input-field text-sm"
              />
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <label className="inline-flex items-center gap-2 text-xs text-[#CCD5E3]">
                <input
                  type="checkbox"
                  checked={galleryForm.isFeatured}
                  onChange={(e) => setGalleryForm({ ...galleryForm, isFeatured: e.target.checked })}
                />
                Mark first photo as Featured
              </label>
              <label className="btn-primary cursor-pointer py-2 text-xs">
                <Upload className="h-3.5 w-3.5" />
                {uploading ? 'Uploading photos...' : 'Select & Upload Photos (JPG/PNG/WEBP)'}
                <input
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => handleMultiGalleryUpload(e.target.files)}
                />
              </label>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {gallery.map((g) => (
              <div key={g._id} className="card-surface overflow-hidden rounded-2xl">
                <img src={g.imageUrl} alt={g.title} className="aspect-[16/10] w-full object-cover" />
                <div className="space-y-2 p-3.5 text-xs">
                  <div className="font-semibold text-white">{g.title}</div>
                  <div className="text-[11px] text-[#F8B17C]">{g.category}</div>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={async () => {
                        await apiRequest(`/about/gallery/${g._id}`, {
                          method: 'PUT',
                          body: { isFeatured: !g.isFeatured } as unknown as BodyInit,
                        });
                        loadAll();
                      }}
                      className={`rounded border px-2 py-1 text-[10px] ${
                        g.isFeatured
                          ? 'border-[#F49B5A] bg-[#F49B5A]/20 text-[#FCD0AD]'
                          : 'border-white/15 text-[#96A5BD]'
                      }`}
                    >
                      <Star className="inline h-3 w-3" /> {g.isFeatured ? 'Featured' : 'Feature'}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await apiRequest(`/about/gallery/${g._id}`, {
                          method: 'PUT',
                          body: { isVisible: !g.isVisible } as unknown as BodyInit,
                        });
                        loadAll();
                      }}
                      className="rounded border border-white/15 px-2 py-1 text-[10px] text-[#CCD5E3]"
                    >
                      {g.isVisible ? 'Visible' : 'Hidden'}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await apiRequest(`/about/gallery/${g._id}`, { method: 'DELETE' });
                        loadAll();
                      }}
                      className="rounded border border-red-500/30 px-2 py-1 text-[10px] text-red-400"
                    >
                      <Trash2 className="inline h-3 w-3" /> Delete
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* D. CAPABILITIES */}
      {subTab === 'capabilities' && (
        <div className="space-y-6">
          <form onSubmit={handleSaveCapability} className="glass-panel space-y-3 rounded-2xl p-6">
            <h3 className="font-display text-lg font-bold text-white">
              {editingCapId ? 'Edit Capability' : 'Add Business Capability'}
            </h3>
            <div className="grid gap-3 sm:grid-cols-3">
              <input
                required
                placeholder="Capability title *"
                value={capForm.title}
                onChange={(e) => setCapForm({ ...capForm, title: e.target.value })}
                className="input-field text-sm"
              />
              <select
                value={capForm.icon}
                onChange={(e) => setCapForm({ ...capForm, icon: e.target.value })}
                className="input-field text-sm"
              >
                {CAP_ICONS.map((ic) => <option key={ic} value={ic}>{ic}</option>)}
              </select>
              <input
                placeholder="Catalog link (e.g. /catalog?vehicle=bolero)"
                value={capForm.catalogLink}
                onChange={(e) => setCapForm({ ...capForm, catalogLink: e.target.value })}
                className="input-field text-sm"
              />
            </div>
            <textarea
              required
              rows={2}
              placeholder="Description *"
              value={capForm.description}
              onChange={(e) => setCapForm({ ...capForm, description: e.target.value })}
              className="input-field text-sm"
            />
            <div className="flex flex-wrap items-center gap-3">
              <label className="btn-secondary cursor-pointer py-2 text-xs">
                <Upload className="h-3.5 w-3.5" /> Optional Photo
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const url = await uploadSingleImage(f);
                    setCapForm({ ...capForm, imageUrl: url });
                  }}
                />
              </label>
              <button type="submit" className="btn-primary py-2 text-xs">
                {editingCapId ? 'Update Capability' : 'Add Capability'}
              </button>
            </div>
          </form>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {capabilities.map((c) => (
              <div key={c._id} className="card-surface space-y-2 rounded-2xl p-4 text-xs">
                <div className="font-semibold text-white">{c.title}</div>
                <p className="text-[#96A5BD]">{c.description}</p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCapId(c._id);
                      setCapForm({
                        title: c.title,
                        description: c.description,
                        icon: c.icon,
                        imageUrl: c.imageUrl,
                        catalogLink: c.catalogLink,
                        sortOrder: c.sortOrder,
                        isVisible: c.isVisible,
                      });
                    }}
                    className="rounded border border-white/15 px-2 py-1 text-[10px] text-white"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await apiRequest(`/about/capabilities/${c._id}`, { method: 'DELETE' });
                      loadAll();
                    }}
                    className="rounded border border-red-500/30 px-2 py-1 text-[10px] text-red-400"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* E. BUSINESS TIMELINE */}
      {subTab === 'timeline' && (
        <div className="space-y-6">
          <form onSubmit={handleSaveMilestone} className="glass-panel space-y-3 rounded-2xl p-6">
            <h3 className="font-display text-lg font-bold text-white">
              {editingMsId ? 'Edit Milestone' : 'Add Verified Milestone'}
            </h3>
            <div className="grid gap-3 sm:grid-cols-4">
              <input
                required
                placeholder="Year *"
                value={msForm.year}
                onChange={(e) => setMsForm({ ...msForm, year: e.target.value })}
                className="input-field text-sm"
              />
              <input
                required
                placeholder="Title *"
                value={msForm.title}
                onChange={(e) => setMsForm({ ...msForm, title: e.target.value })}
                className="input-field text-sm sm:col-span-3"
              />
            </div>
            <textarea
              rows={2}
              placeholder="Milestone description"
              value={msForm.description}
              onChange={(e) => setMsForm({ ...msForm, description: e.target.value })}
              className="input-field text-sm"
            />
            <div className="flex flex-wrap gap-3">
              <label className="btn-secondary cursor-pointer py-2 text-xs">
                <Upload className="h-3.5 w-3.5" /> Optional Photo
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const url = await uploadSingleImage(f);
                    setMsForm({ ...msForm, imageUrl: url });
                  }}
                />
              </label>
              <button type="submit" className="btn-primary py-2 text-xs">
                {editingMsId ? 'Update Milestone' : 'Add Milestone'}
              </button>
            </div>
          </form>

          <div className="space-y-3">
            {milestones.map((ms) => (
              <div key={ms._id} className="card-surface flex items-center justify-between gap-4 rounded-2xl p-4 text-xs">
                <div>
                  <span className="font-mono font-bold text-[#F8B17C]">{ms.year}</span>
                  <span className="ml-2 font-semibold text-white">{ms.title}</span>
                  {ms.description && <p className="mt-1 text-[#96A5BD]">{ms.description}</p>}
                </div>
                <div className="flex shrink-0 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingMsId(ms._id);
                      setMsForm({
                        year: ms.year, title: ms.title, description: ms.description,
                        imageUrl: ms.imageUrl, sortOrder: ms.sortOrder, isVisible: ms.isVisible,
                      });
                    }}
                    className="rounded border border-white/15 px-2.5 py-1 text-white"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await apiRequest(`/about/milestones/${ms._id}`, { method: 'DELETE' });
                      loadAll();
                    }}
                    className="rounded border border-red-500/30 px-2.5 py-1 text-red-400"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
