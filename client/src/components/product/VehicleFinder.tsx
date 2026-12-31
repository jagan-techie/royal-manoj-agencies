import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Truck, ChevronRight, BookmarkCheck, X } from 'lucide-react';
import { useSiteConfig } from '../../context/SiteConfigContext';
import { useMyVehicle } from '../../context/VehicleContext';
import { useToast } from '../../context/ToastContext';
import { useLanguage } from '../../context/LanguageContext';

export function VehicleFinder() {
  const { vehicles, categories } = useSiteConfig();
  const { myVehicle, setMyVehicle, clearMyVehicle } = useMyVehicle();
  const { showToast } = useToast();
  const { t } = useLanguage();
  const navigate = useNavigate();

  const [vehicleCat, setVehicleCat] = useState(myVehicle?.category || '');
  const [brand, setBrand] = useState(myVehicle?.brand || '');
  const [modelSlug, setModelSlug] = useState(myVehicle?.slug || '');
  const [variant, setVariant] = useState(myVehicle?.variant || '');
  const [categorySlug, setCategorySlug] = useState('');
  const [partQuery, setPartQuery] = useState('');

  const brands = useMemo(
    () => Array.from(new Set(vehicles.map((v) => v.brand))).sort(),
    [vehicles]
  );

  const filteredModels = useMemo(
    () =>
      vehicles.filter(
        (v) => (!vehicleCat || v.category === vehicleCat) && (!brand || v.brand === brand)
      ),
    [vehicles, vehicleCat, brand]
  );

  const selectedModel = useMemo(
    () => vehicles.find((v) => v.slug === modelSlug),
    [vehicles, modelSlug]
  );

  const handleFind = (e: React.FormEvent) => {
    e.preventDefault();
    const sp = new URLSearchParams();
    if (modelSlug) {
      sp.set('vehicle', modelSlug);
      setMyVehicle({
        category: vehicleCat || selectedModel?.category,
        brand: brand || selectedModel?.brand,
        slug: modelSlug,
        name: selectedModel?.name || modelSlug,
        variant: variant || undefined,
      });
      showToast(`Saved "${selectedModel?.name || modelSlug}" as My Vehicle`, 'success');
    } else if (vehicleCat) {
      sp.set('vehicle', vehicleCat);
      setMyVehicle({
        category: vehicleCat,
        brand: brand || undefined,
        name:
          vehicleCat === 'bolero'
            ? 'Mahindra Bolero / Pickup'
            : vehicleCat === 'eicher'
              ? 'Eicher Commercial'
              : vehicleCat === 'heavy-lorry'
                ? 'Heavy Trucks & Lorries'
                : 'Commercial Vehicles',
      });
    }
    if (variant) sp.set('variant', variant);
    if (categorySlug) sp.set('category', categorySlug);
    if (partQuery.trim()) sp.set('q', partQuery.trim());
    navigate(`/catalog?${sp.toString()}`);
  };

  return (
    <div className="glass-panel rounded-xl p-5 sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-[#F49B5A]">
            <Truck className="h-4 w-4" />
          </div>
          <div>
            <h3 className="font-display text-lg font-bold tracking-[0.01em] text-white">
              {t('finder.title')}
            </h3>
            <p className="text-xs text-[#96A5BD]">
              {t('finder.subtitle')}
            </p>
          </div>
        </div>

        {myVehicle && (
          <div className="inline-flex items-center gap-2 rounded-lg border border-[#F49B5A]/35 bg-[#F49B5A]/10 px-3 py-1.5 text-xs text-white">
            <BookmarkCheck className="h-3.5 w-3.5 text-[#F8B17C]" />
            <span>
              My Vehicle: <strong>{myVehicle.name}</strong>
              {myVehicle.variant ? ` · ${myVehicle.variant}` : ''}
            </span>
            <button
              type="button"
              onClick={clearMyVehicle}
              className="rounded p-0.5 text-[#96A5BD] hover:text-white"
              aria-label="Clear saved vehicle"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>

      <form onSubmit={handleFind} className="space-y-3">
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          <select
            value={vehicleCat}
            onChange={(e) => {
              setVehicleCat(e.target.value);
              setModelSlug('');
              setVariant('');
            }}
            className="input-field"
            aria-label="Vehicle category"
          >
            <option value="">{t('finder.catPlaceholder')}</option>
            <option value="bolero">{t('finder.catBolero')}</option>
            <option value="eicher">{t('finder.catEicher')}</option>
            <option value="heavy-lorry">{t('finder.catLorry')}</option>
            <option value="commercial">{t('finder.catCommercial')}</option>
          </select>

          <select
            value={brand}
            onChange={(e) => {
              setBrand(e.target.value);
              setModelSlug('');
              setVariant('');
            }}
            className="input-field"
            aria-label="Manufacturer"
          >
            <option value="">{t('finder.brandPlaceholder')}</option>
            {brands.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>

          <select
            value={modelSlug}
            onChange={(e) => {
              setModelSlug(e.target.value);
              setVariant('');
            }}
            className="input-field"
            aria-label="Vehicle model"
          >
            <option value="">{t('finder.modelPlaceholder')}</option>
            {filteredModels.map((v) => (
              <option key={v._id} value={v.slug}>
                {v.name}
              </option>
            ))}
          </select>

          <select
            value={variant}
            onChange={(e) => setVariant(e.target.value)}
            disabled={!selectedModel || selectedModel.variants.length === 0}
            className="input-field disabled:opacity-50"
            aria-label="Vehicle variant"
          >
            <option value="">{t('finder.variantPlaceholder')}</option>
            {(selectedModel?.variants || []).map((vr) => (
              <option key={vr} value={vr}>
                {vr}
              </option>
            ))}
          </select>

          <select
            value={categorySlug}
            onChange={(e) => setCategorySlug(e.target.value)}
            className="input-field"
            aria-label="Part category"
          >
            <option value="">{t('finder.partCatPlaceholder')}</option>
            {categories.map((c) => (
              <option key={c._id} value={c.slug}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6C7D99]" />
            <input
              type="text"
              value={partQuery}
              onChange={(e) => setPartQuery(e.target.value)}
              placeholder={t('finder.searchPlaceholder')}
              className="input-field pl-10"
            />
          </div>
          <button type="submit" className="btn-primary h-[42px] shrink-0 px-6">
            {t('finder.cta')}
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </form>
    </div>
  );
}
