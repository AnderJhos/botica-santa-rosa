// Catálogo inicial. El panel del farmacéutico lo carga en Firestore con un clic.
export const CATEGORIAS = [
  { id: 'dolor', nombre: 'Dolor y fiebre' },
  { id: 'respiratorio', nombre: 'Gripe y respiratorio' },
  { id: 'digestivo', nombre: 'Digestivo' },
  { id: 'vitaminas', nombre: 'Vitaminas' },
  { id: 'cronicos', nombre: 'Tratamientos crónicos' },
  { id: 'bebes', nombre: 'Bebés y niños' },
  { id: 'cuidado', nombre: 'Cuidado personal' },
  { id: 'botiquin', nombre: 'Botiquín' },
]

export const FORMAS = ['tableta', 'cápsula', 'jarabe', 'crema', 'sobre', 'gotas', 'unidad']

const p = (id, nombre, principio, presentacion, laboratorio, categoria, forma, precio, stock, stockMinimo, requiereReceta, vencimiento, tono, descripcion) => ({
  id, nombre, principio, presentacion, laboratorio, categoria, forma, precio, stock, stockMinimo, requiereReceta,
  lote: `L${id.slice(0, 3).toUpperCase()}${String(stock * 7 + 101).slice(-3)}`,
  vencimiento, tono, descripcion,
})

export const CATALOGO_INICIAL = [
  p('paracetamol-500', 'Paracetamol 500 mg', 'Paracetamol', 'Caja x 100 tabletas', 'Portugal', 'dolor', 'tableta', 0.2, 340, 60, false, '2028-03-31', 240, 'Analgésico y antipirético para dolor leve a moderado y fiebre.'),
  p('ibuprofeno-400', 'Ibuprofeno 400 mg', 'Ibuprofeno', 'Blíster x 10 tabletas', 'Medifarma', 'dolor', 'tableta', 3.5, 85, 20, false, '2027-11-30', 20, 'Antiinflamatorio no esteroideo. Tomar con alimentos.'),
  p('naproxeno-550', 'Naproxeno sódico 550 mg', 'Naproxeno', 'Blíster x 10 tabletas', 'Genfar', 'dolor', 'tableta', 6.0, 14, 15, false, '2027-06-30', 300, 'Alivio del dolor muscular, articular y menstrual.'),
  p('panadol-forte', 'Panadol Forte', 'Paracetamol 500 mg', 'Caja x 10 tabletas', 'Haleon', 'dolor', 'tableta', 7.9, 48, 12, false, '2028-01-31', 200, 'Paracetamol de acción rápida para dolor de cabeza.'),
  p('antigripal-noche', 'Antigripal Noche', 'Paracetamol + Clorfenamina', 'Caja x 12 sobres', 'Farmindustria', 'respiratorio', 'sobre', 14.5, 32, 10, false, '2027-04-30', 270, 'Alivia los síntomas de la gripe y ayuda a descansar.'),
  p('ambroxol-jarabe', 'Ambroxol 30 mg/5 mL', 'Ambroxol', 'Frasco x 120 mL', 'Teva', 'respiratorio', 'jarabe', 9.8, 27, 8, false, '2027-02-28', 50, 'Mucolítico para tos con flema.'),
  p('loratadina-10', 'Loratadina 10 mg', 'Loratadina', 'Blíster x 10 tabletas', 'Portugal', 'respiratorio', 'tableta', 2.5, 120, 25, false, '2028-08-31', 170, 'Antihistamínico para rinitis y alergias, no da sueño.'),
  p('salbutamol-inh', 'Salbutamol inhalador', 'Salbutamol 100 mcg', 'Inhalador x 200 dosis', 'GSK', 'respiratorio', 'unidad', 24.0, 6, 5, true, '2027-09-30', 230, 'Broncodilatador de rescate. Requiere receta médica.'),
  p('amoxicilina-500', 'Amoxicilina 500 mg', 'Amoxicilina', 'Blíster x 10 cápsulas', 'AC Farma', 'respiratorio', 'cápsula', 8.0, 64, 20, true, '2027-05-31', 10, 'Antibiótico. Se dispensa solo con receta médica.'),
  p('omeprazol-20', 'Omeprazol 20 mg', 'Omeprazol', 'Blíster x 10 cápsulas', 'Medifarma', 'digestivo', 'cápsula', 3.0, 150, 30, false, '2028-02-29', 320, 'Protector gástrico para acidez y gastritis.'),
  p('sales-rehidratacion', 'Sales de rehidratación', 'Electrolitos orales', 'Caja x 10 sobres', 'Hersil', 'digestivo', 'sobre', 12.0, 22, 10, false, '2027-12-31', 90, 'Repone líquidos y sales en diarreas y deshidratación.'),
  p('simeticona-gotas', 'Simeticona gotas', 'Simeticona 80 mg/mL', 'Frasco x 15 mL', 'Abeefe', 'digestivo', 'gotas', 11.5, 3, 6, false, '2027-01-31', 140, 'Alivia gases y cólicos.'),
  p('vitamina-c-1g', 'Vitamina C 1 g', 'Ácido ascórbico', 'Tubo x 10 efervescentes', 'Bayer', 'vitaminas', 'tableta', 16.9, 40, 10, false, '2027-10-31', 60, 'Refuerza las defensas. Sabor naranja.'),
  p('complejo-b', 'Complejo B', 'Vitaminas B1, B6, B12', 'Frasco x 30 tabletas', 'Lansier', 'vitaminas', 'tableta', 19.5, 18, 6, false, '2026-12-31', 0, 'Apoyo al sistema nervioso y energía.'),
  p('sulfato-ferroso', 'Sulfato ferroso jarabe', 'Hierro', 'Frasco x 180 mL', 'Induquímica', 'vitaminas', 'jarabe', 8.5, 25, 8, false, '2027-07-31', 15, 'Prevención y tratamiento de anemia.'),
  p('metformina-850', 'Metformina 850 mg', 'Metformina', 'Blíster x 10 tabletas', 'Portugal', 'cronicos', 'tableta', 2.8, 210, 40, true, '2028-04-30', 250, 'Control de glucosa en diabetes tipo 2. Con receta.'),
  p('losartan-50', 'Losartán 50 mg', 'Losartán potásico', 'Blíster x 10 tabletas', 'Genfar', 'cronicos', 'tableta', 3.2, 180, 40, true, '2028-06-30', 280, 'Control de presión arterial. Con receta.'),
  p('atorvastatina-20', 'Atorvastatina 20 mg', 'Atorvastatina', 'Blíster x 10 tabletas', 'Teva', 'cronicos', 'tableta', 7.5, 38, 15, true, '2027-08-31', 185, 'Reduce el colesterol. Con receta.'),
  p('paracetamol-gotas', 'Paracetamol pediátrico', 'Paracetamol 100 mg/mL', 'Frasco gotero x 15 mL', 'Portugal', 'bebes', 'gotas', 6.5, 30, 10, false, '2027-03-31', 330, 'Para fiebre y dolor en bebés. Dosificar por peso.'),
  p('crema-panal', 'Crema antipañalitis', 'Óxido de zinc', 'Tubo x 60 g', 'Hipoglós', 'bebes', 'crema', 18.0, 16, 6, false, '2028-01-31', 80, 'Protege y alivia la piel del bebé.'),
  p('suero-fisiologico', 'Suero fisiológico', 'Cloruro de sodio 0.9 %', 'Frasco x 1 L', 'B. Braun', 'botiquin', 'unidad', 5.5, 44, 12, false, '2028-09-30', 210, 'Para limpieza de heridas y lavados nasales.'),
  p('alcohol-70', 'Alcohol 70°', 'Alcohol etílico', 'Frasco x 1 L', 'Alkofarma', 'botiquin', 'unidad', 9.9, 60, 15, false, '2029-01-31', 190, 'Antiséptico de uso externo.'),
  p('gasas-esteriles', 'Gasas estériles 10x10', 'Algodón', 'Sobre x 10 unidades', 'Cofarma', 'botiquin', 'unidad', 4.5, 9, 10, false, '2029-05-31', 100, 'Para curaciones y cubrir heridas.'),
  p('bloqueador-50', 'Bloqueador solar FPS 50', 'Filtro UVA/UVB', 'Tubo x 120 g', 'Eucerin', 'cuidado', 'crema', 69.9, 12, 4, false, '2027-12-31', 45, 'Protección alta. Indispensable en la sierra.'),
  p('balsamo-labial', 'Bálsamo labial', 'Manteca de cacao', 'Barra x 4 g', 'Carmex', 'cuidado', 'unidad', 12.5, 28, 8, false, '2028-03-31', 350, 'Repara labios resecos por el frío y el sol.'),
]
