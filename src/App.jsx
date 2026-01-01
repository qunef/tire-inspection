import React, { useState, useRef, useEffect } from 'react';
import * as tf from '@tensorflow/tfjs'; 
import { Camera, Upload, X, CheckCircle, XCircle, Download, Share2, History, FileText, AlertCircle, Loader } from 'lucide-react';

const TireInspectionApp = () => {
  const [activeTab, setActiveTab] = useState('inspect');
  const [image, setImage] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [result, setResult] = useState(null);
  const [inspectionHistory, setInspectionHistory] = useState([]);
  const [customerName, setCustomerName] = useState('');
  const [vehicleNumber, setVehicleNumber] = useState('');
  const [showCustomerForm, setShowCustomerForm] = useState(false);
  const [model, setModel] = useState(null);
  
  const fileInputRef = useRef(null);
  const cameraInputRef = useRef(null);

  // Load history from storage on mount
  useEffect(() => {
    loadHistory();
  }, []);

  const loadHistory = async () => {
    try {
      const historyData = await window.storage.list('inspection:');
      if (historyData && historyData.keys) {
        const inspections = await Promise.all(
          historyData.keys.map(async (key) => {
            const data = await window.storage.get(key);
            return data ? JSON.parse(data.value) : null;
          })
        );
        setInspectionHistory(inspections.filter(Boolean).sort((a, b) => b.timestamp - a.timestamp));
      }
    } catch (error) {
      console.log('Loading history:', error);
    }
  };

  const handleFileSelect = (e, isCamera = false) => {
    const file = e.target.files[0];
    if (file) {
      setImage(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result);
      };
      reader.readAsDataURL(file);
      setResult(null);
      setShowCustomerForm(true);
    }
  };

  const analyzeImage = async () => {
    if (!image) return;

    setIsAnalyzing(true);
    
    // Simulate AI analysis (replace with your TensorFlow.js model)
    setTimeout(async () => {
      // Mock result - replace with actual model prediction
      const mockResult = {
        status: Math.random() > 0.3 ? 'GOOD' : 'DEFECT',
        confidence: (85 + Math.random() * 14).toFixed(1),
        defectType: Math.random() > 0.3 ? null : ['Crack', 'Bulge', 'Worn Tread', 'Puncture'][Math.floor(Math.random() * 4)],
        recommendation: Math.random() > 0.3 ? 'Ban dalam kondisi baik dan aman digunakan' : 'Segera ganti ban untuk keselamatan',
        timestamp: Date.now(),
        customerName: customerName || 'Pelanggan',
        vehicleNumber: vehicleNumber || '-',
        imageData: imagePreview
      };

      setResult(mockResult);
      setIsAnalyzing(false);

      // Save to history
      const inspectionId = `inspection:${Date.now()}`;
      try {
        await window.storage.set(inspectionId, JSON.stringify(mockResult));
        await loadHistory();
      } catch (error) {
        console.log('Saving history:', error);
      }
    }, 2500);
  };

  const resetInspection = () => {
    setImage(null);
    setImagePreview(null);
    setResult(null);
    setCustomerName('');
    setVehicleNumber('');
    setShowCustomerForm(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (cameraInputRef.current) cameraInputRef.current.value = '';
  };

  const downloadReport = () => {
    if (!result) return;
    
    const reportData = `
LAPORAN INSPEKSI BAN
===================
Tanggal: ${new Date(result.timestamp).toLocaleString('id-ID')}
Pelanggan: ${result.customerName}
No. Kendaraan: ${result.vehicleNumber}

STATUS: ${result.status}
Confidence: ${result.confidence}%
${result.defectType ? `Jenis Defect: ${result.defectType}` : ''}

Rekomendasi:
${result.recommendation}
    `.trim();

    const blob = new Blob([reportData], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Inspeksi-Ban-${result.vehicleNumber || 'Report'}-${Date.now()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const shareToWhatsApp = () => {
    if (!result) return;
    
    const message = `*HASIL INSPEKSI BAN*%0A%0A` +
      `Pelanggan: ${result.customerName}%0A` +
      `No. Kendaraan: ${result.vehicleNumber}%0A` +
      `Status: *${result.status}*%0A` +
      `Confidence: ${result.confidence}%%0A` +
      `${result.defectType ? `Defect: ${result.defectType}%0A` : ''}%0A` +
      `Rekomendasi: ${result.recommendation}`;
    
    window.open(`https://wa.me/?text=${message}`, '_blank');
  };

  const clearHistory = async () => {
    if (confirm('Hapus semua riwayat inspeksi?')) {
      try {
        const historyData = await window.storage.list('inspection:');
        if (historyData && historyData.keys) {
          await Promise.all(
            historyData.keys.map(key => window.storage.delete(key))
          );
        }
        setInspectionHistory([]);
      } catch (error) {
        console.log('Clearing history:', error);
      }
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-900 to-slate-900">
      {/* Header */}
      <div className="bg-slate-900/80 backdrop-blur-sm border-b border-blue-500/30 sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-white flex items-center gap-2">
                <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-cyan-500 rounded-lg flex items-center justify-center">
                  🛞
                </div>
                Inspeksi Ban AI
              </h1>
              <p className="text-blue-300 text-sm mt-1">Sistem Deteksi Defect Otomatis</p>
            </div>
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="max-w-6xl mx-auto px-4 mt-6">
        <div className="flex gap-2 bg-slate-800/50 p-1 rounded-xl border border-slate-700">
          <button
            onClick={() => setActiveTab('inspect')}
            className={`flex-1 py-3 px-4 rounded-lg font-medium transition-all ${
              activeTab === 'inspect'
                ? 'bg-gradient-to-r from-blue-500 to-cyan-500 text-white shadow-lg'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Camera className="inline mr-2" size={20} />
            Inspeksi
          </button>
          <button
            onClick={() => setActiveTab('history')}
            className={`flex-1 py-3 px-4 rounded-lg font-medium transition-all ${
              activeTab === 'history'
                ? 'bg-gradient-to-r from-blue-500 to-cyan-500 text-white shadow-lg'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <History className="inline mr-2" size={20} />
            Riwayat ({inspectionHistory.length})
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-6xl mx-auto px-4 py-6">
        {activeTab === 'inspect' ? (
          <div className="space-y-6">
            {/* Upload Section */}
            {!imagePreview && (
              <div className="bg-slate-800/50 backdrop-blur-sm rounded-2xl p-8 border border-slate-700">
                <h2 className="text-xl font-semibold text-white mb-6 text-center">Pilih Foto Ban untuk Dianalisis</h2>
                <div className="grid md:grid-cols-2 gap-4">
                  <button
                    onClick={() => cameraInputRef.current?.click()}
                    className="group relative overflow-hidden bg-gradient-to-br from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white p-8 rounded-xl transition-all duration-300 shadow-lg hover:shadow-2xl hover:scale-105"
                  >
                    <Camera className="mx-auto mb-3" size={48} />
                    <div className="font-semibold text-lg">Ambil Foto</div>
                    <div className="text-sm opacity-90 mt-1">Gunakan kamera</div>
                    <input
                      ref={cameraInputRef}
                      type="file"
                      accept="image/*"
                      capture="environment"
                      onChange={(e) => handleFileSelect(e, true)}
                      className="hidden"
                    />
                  </button>

                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="group relative overflow-hidden bg-gradient-to-br from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 text-white p-8 rounded-xl transition-all duration-300 shadow-lg hover:shadow-2xl hover:scale-105"
                  >
                    <Upload className="mx-auto mb-3" size={48} />
                    <div className="font-semibold text-lg">Upload Foto</div>
                    <div className="text-sm opacity-90 mt-1">Dari galeri</div>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleFileSelect}
                      className="hidden"
                    />
                  </button>
                </div>

                <div className="mt-6 p-4 bg-blue-500/10 border border-blue-500/30 rounded-lg">
                  <div className="flex items-start gap-3">
                    <AlertCircle className="text-blue-400 flex-shrink-0 mt-0.5" size={20} />
                    <div className="text-sm text-blue-300">
                      <p className="font-medium mb-1">Tips Foto yang Baik:</p>
                      <ul className="space-y-1 text-blue-300/80">
                        <li>• Ambil foto seluruh permukaan ban</li>
                        <li>• Pastikan pencahayaan cukup</li>
                        <li>• Hindari bayangan atau pantulan</li>
                        <li>• Foto dari jarak 30-50 cm</li>
                      </ul>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Customer Form */}
            {imagePreview && showCustomerForm && !result && (
              <div className="bg-slate-800/50 backdrop-blur-sm rounded-2xl p-6 border border-slate-700">
                <h3 className="text-lg font-semibold text-white mb-4">Data Pelanggan (Opsional)</h3>
                <div className="grid md:grid-cols-2 gap-4 mb-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-2">Nama Pelanggan</label>
                    <input
                      type="text"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Contoh: Budi Santoso"
                      className="w-full px-4 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white placeholder-slate-400 focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-2">No. Kendaraan</label>
                    <input
                      type="text"
                      value={vehicleNumber}
                      onChange={(e) => setVehicleNumber(e.target.value)}
                      placeholder="Contoh: B 1234 XYZ"
                      className="w-full px-4 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white placeholder-slate-400 focus:outline-none focus:border-blue-500"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Image Preview & Analysis */}
            {imagePreview && (
              <div className="bg-slate-800/50 backdrop-blur-sm rounded-2xl p-6 border border-slate-700">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-semibold text-white">Foto Ban</h3>
                  <button
                    onClick={resetInspection}
                    className="text-slate-400 hover:text-white transition-colors"
                  >
                    <X size={24} />
                  </button>
                </div>

                <div className="grid md:grid-cols-2 gap-6">
                  <div>
                    <img
                      src={imagePreview}
                      alt="Preview"
                      className="w-full rounded-lg border-2 border-slate-600 shadow-xl"
                    />
                  </div>

                  <div className="flex flex-col justify-center">
                    {!result && !isAnalyzing && (
                      <button
                        onClick={analyzeImage}
                        className="w-full bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600 text-white font-semibold py-4 px-6 rounded-xl transition-all duration-300 shadow-lg hover:shadow-2xl transform hover:scale-105"
                      >
                        <FileText className="inline mr-2" size={24} />
                        Analisis Sekarang
                      </button>
                    )}

                    {isAnalyzing && (
                      <div className="text-center py-8">
                        <Loader className="animate-spin mx-auto mb-4 text-blue-400" size={48} />
                        <p className="text-white font-medium text-lg">Menganalisis Ban...</p>
                        <p className="text-slate-400 text-sm mt-2">Mohon tunggu sebentar</p>
                        <div className="mt-4 bg-slate-700 rounded-full h-2 overflow-hidden">
                          <div className="bg-gradient-to-r from-blue-500 to-cyan-500 h-full animate-pulse" style={{width: '70%'}}></div>
                        </div>
                      </div>
                    )}

                    {result && (
                      <div className="space-y-4">
                        {/* Status Card */}
                        <div className={`p-6 rounded-xl border-2 ${
                          result.status === 'GOOD'
                            ? 'bg-green-500/10 border-green-500'
                            : 'bg-red-500/10 border-red-500'
                        }`}>
                          <div className="flex items-center justify-center gap-3 mb-3">
                            {result.status === 'GOOD' ? (
                              <CheckCircle className="text-green-400" size={48} />
                            ) : (
                              <XCircle className="text-red-400" size={48} />
                            )}
                            <div>
                              <div className={`text-3xl font-bold ${
                                result.status === 'GOOD' ? 'text-green-400' : 'text-red-400'
                              }`}>
                                {result.status}
                              </div>
                              <div className="text-sm text-slate-300">
                                Confidence: {result.confidence}%
                              </div>
                            </div>
                          </div>

                          {result.defectType && (
                            <div className="mt-3 p-3 bg-red-500/20 rounded-lg border border-red-500/30">
                              <p className="text-red-300 text-sm font-medium">
                                Jenis Defect: {result.defectType}
                              </p>
                            </div>
                          )}
                        </div>

                        {/* Customer Info */}
                        {(result.customerName || result.vehicleNumber !== '-') && (
                          <div className="p-4 bg-slate-700/50 rounded-lg">
                            <div className="text-sm text-slate-300 space-y-1">
                              <p><span className="font-medium">Pelanggan:</span> {result.customerName}</p>
                              <p><span className="font-medium">Kendaraan:</span> {result.vehicleNumber}</p>
                            </div>
                          </div>
                        )}

                        {/* Recommendation */}
                        <div className="p-4 bg-blue-500/10 border border-blue-500/30 rounded-lg">
                          <p className="text-sm font-medium text-blue-300 mb-1">Rekomendasi:</p>
                          <p className="text-white">{result.recommendation}</p>
                        </div>

                        {/* Action Buttons */}
                        <div className="grid grid-cols-2 gap-3">
                          <button
                            onClick={shareToWhatsApp}
                            className="flex items-center justify-center gap-2 bg-green-600 hover:bg-green-700 text-white py-3 px-4 rounded-lg transition-colors font-medium"
                          >
                            <Share2 size={20} />
                            WhatsApp
                          </button>
                          <button
                            onClick={downloadReport}
                            className="flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white py-3 px-4 rounded-lg transition-colors font-medium"
                          >
                            <Download size={20} />
                            Download
                          </button>
                        </div>

                        <button
                          onClick={resetInspection}
                          className="w-full bg-slate-700 hover:bg-slate-600 text-white py-3 px-4 rounded-lg transition-colors font-medium"
                        >
                          Inspeksi Baru
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        ) : (
          /* History Tab */
          <div className="bg-slate-800/50 backdrop-blur-sm rounded-2xl p-6 border border-slate-700">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-semibold text-white">Riwayat Inspeksi</h2>
              {inspectionHistory.length > 0 && (
                <button
                  onClick={clearHistory}
                  className="text-red-400 hover:text-red-300 text-sm font-medium"
                >
                  Hapus Semua
                </button>
              )}
            </div>

            {inspectionHistory.length === 0 ? (
              <div className="text-center py-12">
                <History className="mx-auto mb-4 text-slate-600" size={64} />
                <p className="text-slate-400">Belum ada riwayat inspeksi</p>
              </div>
            ) : (
              <div className="space-y-4">
                {inspectionHistory.map((item, index) => (
                  <div
                    key={index}
                    className="bg-slate-700/50 rounded-lg p-4 border border-slate-600 hover:border-blue-500/50 transition-colors"
                  >
                    <div className="flex gap-4">
                      <img
                        src={item.imageData}
                        alt="Inspection"
                        className="w-24 h-24 rounded-lg object-cover border border-slate-600"
                      />
                      <div className="flex-1">
                        <div className="flex items-start justify-between mb-2">
                          <div>
                            <p className="text-white font-medium">{item.customerName}</p>
                            <p className="text-slate-400 text-sm">{item.vehicleNumber}</p>
                          </div>
                          <div className={`px-3 py-1 rounded-full text-sm font-medium ${
                            item.status === 'GOOD'
                              ? 'bg-green-500/20 text-green-400'
                              : 'bg-red-500/20 text-red-400'
                          }`}>
                            {item.status}
                          </div>
                        </div>
                        <p className="text-slate-300 text-sm mb-2">{item.recommendation}</p>
                        <p className="text-slate-500 text-xs">
                          {new Date(item.timestamp).toLocaleString('id-ID')}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="max-w-6xl mx-auto px-4 py-6 text-center">
        <p className="text-slate-500 text-sm">
          © 2026 Sistem Inspeksi Ban AI - Powered by TensorFlow
        </p>
      </div>
    </div>
  );
};

export default TireInspectionApp;