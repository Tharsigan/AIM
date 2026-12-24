-- ==============================================================================
-- SEED DATA: SRI LANKAN GCE A/L PHYSICS & CHEMISTRY SYLLABUS UNITS + SETTINGS
-- ==============================================================================

INSERT INTO public.subjects (name, slug, description, icon)
VALUES
  (
    'Physics',
    'physics',
    'Master Mechanics, Oscillations & Waves, Thermal Physics, Gravitational & Electrostatic Fields, Current Electricity, Electronics, and Matter & Radiation.',
    'atom'
  ),
  (
    'Chemistry',
    'chemistry',
    'Excel in Atomic Structure, Chemical Bonding, Energetics, Equilibrium, Electrochemistry, s/p/d-Block Elements, Organic Chemistry, and Industrial Chemistry.',
    'flask-conical'
  )
ON CONFLICT (slug) DO NOTHING;

-- Seed Physics Units
WITH phys AS (SELECT id FROM public.subjects WHERE slug = 'physics')
INSERT INTO public.units (subject_id, unit_number, title, description)
SELECT phys.id, u.num, u.title, u.descr
FROM phys, (VALUES
  (1, 'Measurement', 'Physical quantities, units, dimensions, and measuring instruments'),
  (2, 'Mechanics', 'Kinematics, Newton''s laws, work, energy, power, rotational & circular motion'),
  (3, 'Oscillations and Waves', 'SHM, mechanical waves, sound, Doppler effect, and wave optics'),
  (4, 'Thermal Physics', 'Thermometry, thermal expansion, ideal gases, and thermodynamics'),
  (5, 'Gravitational Field', 'Newton''s law of gravitation, field intensity, potential, and satellites'),
  (6, 'Electrostatic Field', 'Coulomb''s law, electric field, Gauss''s theorem, and capacitors'),
  (7, 'Magnetic Field', 'Magnetic flux density, Biot-Savart law, force on currents, and electromagnetic induction'),
  (8, 'Current Electricity', 'Ohm''s law, Kirchhoff''s laws, potentiometer, Wheatstone bridge, and AC circuits'),
  (9, 'Electronics', 'Semiconductors, p-n junction diodes, transistors, and logic gates'),
  (10, 'Mechanical Properties of Matter', 'Elasticity, viscosity, surface tension, and fluid dynamics'),
  (11, 'Matter and Radiation', 'Photoelectric effect, X-rays, nuclear physics, and radioactivity')
) AS u(num, title, descr)
ON CONFLICT (subject_id, unit_number) DO NOTHING;

-- Seed Chemistry Units
WITH chem AS (SELECT id FROM public.subjects WHERE slug = 'chemistry')
INSERT INTO public.units (subject_id, unit_number, title, description)
SELECT chem.id, u.num, u.title, u.descr
FROM chem, (VALUES
  (1, 'Atomic Structure', 'Quantum numbers, electron configurations, ionization energy, and spectra'),
  (2, 'Structure and Bonding', 'Ionic, covalent, metallic bonding, VSEPR theory, and intermolecular forces'),
  (3, 'Chemical Calculations', 'Mole concept, stoichiometry, titrations, and oxidation numbers'),
  (4, 'Gaseous State of Matter', 'Ideal gas equation, Dalton''s law, kinetic molecular theory, and real gases'),
  (5, 'Energetics', 'Enthalpy changes, Hess''s law, Born-Haber cycle, entropy, and Gibbs free energy'),
  (6, 'Chemistry of s, p and d Block Elements', 'Periodic trends, group properties, transition metals, and coordination complexes'),
  (7, 'Basic Concepts of Organic Chemistry', 'IUPAC nomenclature, isomerism, and reaction mechanisms'),
  (8, 'Hydrocarbons and Halohydrocarbons', 'Alkanes, alkenes, alkynes, benzene, and alkyl halides'),
  (9, 'Oxygen Containing Organic Compounds', 'Alcohols, phenols, aldehydes, ketones, carboxylic acids, and esters'),
  (10, 'Nitrogen Containing Organic Compounds', 'Amines, amides, and diazonium salts'),
  (11, 'Chemical Kinetics', 'Rate equations, order of reaction, activation energy, and catalysis'),
  (12, 'Equilibrium', 'Chemical equilibrium, Le Chatelier''s principle, ionic equilibrium, pH, buffers, and Ksp'),
  (13, 'Electrochemistry', 'Electrode potentials, galvanic cells, electrolysis, and Nernst equation'),
  (14, 'Industrial Chemistry and Environmental Pollution', 'Ammonia, sulfuric acid, polymers, and environmental chemistry')
) AS u(num, title, descr)
ON CONFLICT (subject_id, unit_number) DO NOTHING;

-- Seed default Website Settings (only if empty)
INSERT INTO public.website_settings (whatsapp_community_url, contact_email, contact_phone, site_description)
SELECT
  'https://chat.whatsapp.com/your-community-invite-code',
  'support@alscience.lk',
  '+94 77 000 0000',
  'Sri Lankan GCE A/L Physics and Chemistry Learning Platform with Daily MCQ Challenges, AI-powered PDF resources, and interactive practice.'
WHERE NOT EXISTS (SELECT 1 FROM public.website_settings);
