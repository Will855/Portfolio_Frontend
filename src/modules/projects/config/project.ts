/**
 * IDs de proyectos (páginas /page/:id).
 * Los datos (título, descripción, URLs, imagen) vienen de Supabase (cards)
 * y el contenido editable de Supabase (project_content).
 */
export const projectIds: string[] = ['1', '2', '3', '4', '5', '6', '7', '8', '10'];

/** Fallback de metadata cuando Supabase no devuelve projects_meta (para useProjectsMeta). */
export const projectMetaFallback: Record<string, { codeUrl: string; demoUrl: string; bgProyect: string }> = {
  '1': { codeUrl: 'https://github.com/parz7val/fakeStore', demoUrl: 'https://fakestore-edf2003.web.app/', bgProyect: '/images/bg-proyecto2.jpg' },
  '2': { codeUrl: 'https://github.com/parz7val/Carrito-de-Compras-JavaScript', demoUrl: 'https://parz7val.github.io/Carrito-de-Compras-JavaScript/', bgProyect: '/images/bg-proyecto2.jpg' },
  '3': { codeUrl: 'https://github.com/parz7val/Barberia--Agendado-de-citas-', demoUrl: 'https://parz7val.github.io/Barberia--Agendado-de-citas-/#servicios', bgProyect: '/images/bg-proyecto2.jpg' },
  '4': { codeUrl: 'https://github.com/parz7val/formulario', demoUrl: 'https://parz7val.github.io/formulario/', bgProyect: '/images/bg-proyecto2.jpg' },
  '5': { codeUrl: 'https://github.com/parz7val/paleta-de-colores', demoUrl: 'https://parz7val.github.io/paleta-de-colores/', bgProyect: '/images/bg-proyecto2.jpg' },
  '6': { codeUrl: 'https://github.com/parz7val/CRUD-NodeJS', demoUrl: '/page/6', bgProyect: '/images/bg-proyecto2.jpg' },
  '7': { codeUrl: 'https://github.com/parz7val/HeadPhones', demoUrl: 'https://parz7val.github.io/HeadPhones/', bgProyect: '/images/bg-proyecto1.jpg' },
  '8': { codeUrl: 'https://github.com/parz7val/rick-doom-c137', demoUrl: '/demos/rick-doom/index.html', bgProyect: '/images/bg-proyecto2.jpg' },
  '10': { codeUrl: 'https://github.com/parz7val/copa-urb', demoUrl: '', bgProyect: '/images/bg-proyecto2.jpg' },
};
