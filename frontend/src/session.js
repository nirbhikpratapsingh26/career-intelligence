// One id per page load: the backend keeps your documents under this id.
export const SESSION_ID = 'sess_' + Math.random().toString(36).slice(2, 11);

// Local backend by default. For the online version set REACT_APP_API_URL.
export const API = process.env.REACT_APP_API_URL || 'https://career-intel-backend-yeec.onrender.com';

// Text of the uploaded or pasted documents. The page sends it with every request.
export const DOCS = { resume: '', job_description: '' };
