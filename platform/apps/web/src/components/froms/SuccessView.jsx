import React from 'react';
import { FiCheckCircle } from 'react-icons/fi';

const SuccessView = () => (
  <div className="space-y-6 text-center" role="alert" aria-live="assertive">
    <FiCheckCircle size={32} className="text-green-700 mb-2 mx-auto" aria-hidden="true" />
    <h2 className="font-bold text-lg text-green-700">Login Successful</h2>
    <p className="text-gray-700 text-sm">You have successfully signed in.</p>
  </div>
);

export default React.memo(SuccessView);