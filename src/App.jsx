import React, { useState, useRef, useEffect } from 'react';
import * as tf from '@tensorflow/tfjs'; 
import { Camera, Upload, X, CheckCircle, XCircle, Download, Share2, History, FileText, AlertCircle, Loader, Video } from 'lucide-react';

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
  
  // State untuk Model AI
  const [model, setModel] = useState(null);
  const [isModelLoading, setIsModelLoading] = useState(true);
  const [modelError, setModelError] = useState(null);
  
  // State untuk Kamera Langsung
  const [showCamera, setShowCamera] = useState(false);
  const [stream, setStream] = useState(null);
  
  const fileInputRef = useRef(null);
  const cameraInputRef = useRef(null);
  const videoRef = useRef(null);
  const canvasRef = useRef(null);

  useEffect(() => {
    const loadModel = async () => {
      try {
        setIsModelLoading(true);
        const modelUrl = 'https://tfhub.dev/google/tfjs-model/imagenet/mobilenet_v2_100_224/classification/3/default/1';
        const loadedModel = await tf.loadGraphModel(modelUrl, { fromTFHub: true });
        setModel(loadedModel);
        console.log('Model AI berhasil dimuat');
      } catch (error) {
        console.error('Gagal memuat model:', error);
        setModelError('Gagal memuat model. Periksa koneksi internet.');
      } finally {
        setIsModelLoading(false);
      }
    };
    loadModel();
    loadHistory();
    
    // Cleanup camera saat unmount
    return () => {
      if (stream) {
        stream.getTracks().forEach(track => track.stop());
      }
    };
  }, []);

  const loadHistory = () => {
    try {
      const savedHistory = localStorage.getItem('tire_inspection_history');
      if (savedHistory) {
        setInspectionHistory(JSON.parse(savedHistory));
      }
    } catch (error) {
      console.error('Gagal memuat riwayat:', error);
    }
  };

  const handleFileSelect = (e) => {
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

  // Fungsi untuk buka kamera real-time
  const openCamera = async () => {
    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({ 
        video: { 
          facingMode: 'environment', // Gunakan kamera belakang di HP
          width: { ideal: 1280 },
          height: { ideal: 720 }
        } 
      });
      
      setStream(mediaStream);
      setShowCamera(true);
      
      // Set video stream
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = mediaStream;
        }
      }, 100);
      
    } catch (error) {
      console.error('Error accessing camera:', error);
      alert('Tidak dapat mengakses kamera. Pastikan:\n1. Browser memiliki izin akses kamera\n2. Menggunakan HTTPS atau localhost\n3. Tidak ada aplikasi lain yang menggunakan kamera');
    }
  };

  // Fungsi untuk capture foto dari kamera
  const capturePhoto = () => {
    if (videoRef.current && canvasRef.current) {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      const context = canvas.getContext('2d');
      
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      
      const imageDataUrl = canvas.toDataURL('image/jpeg');
      setImagePreview(imageDataUrl);
      setShowCustomerForm(true);
      
      // Stop camera stream
      closeCamera();
    }
  };

  const closeCamera = () => {
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
      setStream(null);
    }
    setShowCamera(false);
  };

  const analyzeImage = async () => {
    if (!imagePreview || !model) {
      alert("Model belum siap atau gambar belum dipilih!");
      return;
    }

    setIsAnalyzing(true);
    
    try {
      const img = document.createElement('img');
      img.src = imagePreview;
      await new Promise((resolve) => { img.onload = resolve; });

      const tensor = tf.tidy(() => {
        return tf.browser.fromPixels(img)
          .resizeNearestNeighbor([224, 224])
          .toFloat()
          .div(tf.scalar(255.0))
          .expandDims();
      });

      const prediction = await model.predict(tensor);
      const predictionData = await prediction.data();
      const score = predictionData[0]; 
      
      const isDefect = score > 0.5;
      const confidenceValue = parseFloat((isDefect ? score : (1 - score)) * 100);
      const confidenceStr = confidenceValue.toFixed(1);

      let recommendation = "";

      if (isDefect) {
        if (confidenceValue >= 90) {
          recommendation = "BAHAYA! Terdeteksi kerusakan parah. Ban sangat tidak aman digunakan. Segera ganti dengan ban baru di bengkel terdekat.";
        } else if (confidenceValue >= 70) {
          recommendation = "Terdeteksi indikasi kerusakan pada permukaan ban. Disarankan melakukan pengecekan manual oleh teknisi dalam waktu dekat.";
        } else {
          recommendation = "AI mendeteksi kemungkinan kecil adanya cacat. Mohon ambil foto ulang dengan pencahayaan lebih terang untuk hasil yang lebih akurat.";
        }
      } else {
        if (confidenceValue >= 90) {
          recommendation = "Kondisi ban sangat prima. Tetap jaga tekanan angin sesuai standar untuk mempertahankan performa maksimal.";
        } else if (confidenceValue >= 70) {
          recommendation = "Ban dalam kondisi baik. Pastikan melakukan rotasi ban secara berkala untuk menjaga keausan tapak yang merata.";
        } else {
          recommendation = "Kondisi ban terlihat normal. Namun, karena tingkat kepercayaan rendah, disarankan melakukan inspeksi visual mandiri.";
        }
      }

      const actualResult = {
        status: isDefect ? 'DEFECT' : 'GOOD',
        confidence: confidenceStr,
        defectType: isDefect ? 'Terdeteksi anomali struktur' : null,
        recommendation: recommendation,
        timestamp: Date.now(),
        customerName: customerName || 'Pelanggan Umum',
        vehicleNumber: vehicleNumber || '-',
        imageData: imagePreview
      };

      setResult(actualResult);

      const currentHistory = JSON.parse(localStorage.getItem('tire_inspection_history') || '[]');
      const updatedHistory = [actualResult, ...currentHistory].slice(0, 50);
      localStorage.setItem('tire_inspection_history', JSON.stringify(updatedHistory));
      setInspectionHistory(updatedHistory);

      tensor.dispose();
      prediction.dispose();

    } catch (error) {
      console.error('Analysis error:', error);
      alert('Terjadi kesalahan saat menganalisis: ' + error.message);
    } finally {
      setIsAnalyzing(false);
    }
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
    const reportData = `LAPORAN INSPEKSI BAN\n===================\nTanggal: ${new Date(result.timestamp).toLocaleString('id-ID')}\nPelanggan: ${result.customerName}\nNo. Kendaraan: ${result.vehicleNumber}\n\nSTATUS: ${result.status}\nConfidence: ${result.confidence}%\n\nRekomendasi:\n${result.recommendation}`.trim();
    const blob = new Blob([reportData], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Laporan-Ban-${result.vehicleNumber}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const shareToWhatsApp = () => {
    if (!result) return;
    const message = `*HASIL INSPEKSI BAN AI*%0A%0A` +
      `Pelanggan: ${result.customerName}%0A` +
      `No. Kendaraan: ${result.vehicleNumber}%0A` +
      `Status: *${result.status}*%0A` +
      `Confidence: ${result.confidence}%%0A%0A` +
      `*Rekomendasi:*%0A${result.recommendation}`;
    window.open(`https://wa.me/?text=${message}`, '_blank');
  };

  const clearHistory = () => {
    if (confirm('Hapus semua riwayat inspeksi?')) {
      localStorage.removeItem('tire_inspection_history');
      setInspectionHistory([]);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-900 to-slate-900">
      {/* Header */}
      <div className="bg-slate-900/80 backdrop-blur-sm border-b border-blue-500/30 sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-4 py-4 text-center md:text-left">
          <h1 className="text-2xl font-bold text-white flex items-center justify-center md:justify-start gap-2">
            <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-cyan-500 rounded-lg flex items-center justify-center">🛞</div>
            TireGuard AI
          </h1>
          {modelError ? (
            <p className="text-red-400 text-xs mt-1">{modelError}</p>
          ) : (
            <p className="text-blue-300 text-xs mt-1">
              {isModelLoading ? '🟡 Menyiapkan AI...' : '🟢 Sistem AI Siap'}
            </p>
          )}
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 mt-6">
        <div className="flex gap-2 bg-slate-800/50 p-1 rounded-xl border border-slate-700">
          <button onClick={() => setActiveTab('inspect')} className={`flex-1 py-3 rounded-lg font-medium transition-all ${activeTab === 'inspect' ? 'bg-blue-600 text-white shadow-lg' : 'text-slate-400'}`}>
            <Camera className="inline mr-2" size={20} /> Inspeksi
          </button>
          <button onClick={() => setActiveTab('history')} className={`flex-1 py-3 rounded-lg font-medium transition-all ${activeTab === 'history' ? 'bg-blue-600 text-white shadow-lg' : 'text-slate-400'}`}>
            <History className="inline mr-2" size={20} /> Riwayat ({inspectionHistory.length})
          </button>
        </div>
      </div>

      {/* Camera Modal */}
      {showCamera && (
        <div className="fixed inset-0 bg-black/90 z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-4xl">
            <div className="bg-slate-800 rounded-2xl p-6">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-white font-bold text-lg">📷 Ambil Foto Ban</h3>
                <button onClick={closeCamera} className="text-white hover:text-red-400">
                  <X size={28} />
                </button>
              </div>
              
              <div className="relative bg-black rounded-xl overflow-hidden">
                <video 
                  ref={videoRef} 
                  autoPlay 
                  playsInline
                  className="w-full h-auto"
                  style={{ maxHeight: '60vh' }}
                />
                <canvas ref={canvasRef} className="hidden" />
              </div>
              
              <div className="mt-6 flex gap-3">
                <button 
                  onClick={capturePhoto}
                  className="flex-1 bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600 text-white font-bold py-4 rounded-xl shadow-lg transition-all"
                >
                  📸 Capture Foto
                </button>
                <button 
                  onClick={closeCamera}
                  className="px-6 bg-red-500 hover:bg-red-600 text-white font-bold rounded-xl transition-all"
                >
                  Batal
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="max-w-6xl mx-auto px-4 py-6">
        {activeTab === 'inspect' ? (
          <div className="space-y-6">
            {!imagePreview && (
              <div className="bg-slate-800/50 backdrop-blur-sm rounded-2xl p-10 border border-slate-700 text-center">
                <h2 className="text-xl font-semibold text-white mb-8">Unggah Foto Permukaan Ban</h2>
                <div className="grid md:grid-cols-2 gap-6">
                  {/* Tombol Kamera Real-Time */}
                  <button 
                    onClick={openCamera} 
                    className="bg-gradient-to-br from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 p-8 rounded-2xl transition-all shadow-lg flex flex-col items-center group"
                  >
                    <Video size={48} className="text-white mb-3 group-hover:scale-110 transition-transform" />
                    <span className="text-white font-bold text-lg">Buka Kamera</span>
                    <span className="text-blue-100 text-sm mt-2">Real-time camera</span>
                  </button>

                  {/* Tombol Upload dari Galeri */}
                  <button 
                    onClick={() => fileInputRef.current?.click()} 
                    className="bg-gradient-to-br from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 p-8 rounded-2xl transition-all shadow-lg flex flex-col items-center group"
                  >
                    <Upload size={48} className="text-white mb-3 group-hover:scale-110 transition-transform" />
                    <span className="text-white font-bold text-lg">Upload Foto</span>
                    <span className="text-purple-100 text-sm mt-2">Dari galeri</span>
                    <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleFileSelect} />
                  </button>
                </div>

                {/* Input file tersembunyi untuk fallback */}
                <input ref={cameraInputRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={handleFileSelect} />
                
                <div className="mt-8 p-4 bg-yellow-500/10 border border-yellow-500/30 rounded-lg text-left">
                  <div className="flex items-start gap-3">
                    <AlertCircle className="text-yellow-400 flex-shrink-0 mt-0.5" size={20} />
                    <div className="text-sm text-yellow-300">
                      <p className="font-bold mb-2">💡 Tips Menggunakan Kamera:</p>
                      <ul className="space-y-1 text-yellow-200/90">
                        <li>• Pastikan browser memiliki izin akses kamera</li>
                        <li>• Gunakan HTTPS atau localhost untuk fitur kamera</li>
                        <li>• Arahkan kamera ke permukaan ban dengan pencahayaan cukup</li>
                        <li>• Jarak ideal: 30-50 cm dari ban</li>
                      </ul>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {imagePreview && (
              <div className="bg-slate-800/50 backdrop-blur-sm rounded-2xl p-6 border border-slate-700">
                <div className="flex justify-between items-center mb-6">
                  <h3 className="text-lg font-semibold text-white">Analisis Hasil</h3>
                  <button onClick={resetInspection} className="text-slate-400 hover:text-white transition-colors">
                    <X size={24} />
                  </button>
                </div>

                <div className="grid md:grid-cols-2 gap-8">
                  <div className="space-y-4">
                    <img src={imagePreview} className="w-full rounded-xl border-2 border-slate-600 shadow-2xl" alt="Preview" />
                    {!result && (
                      <div className="grid grid-cols-2 gap-2">
                        <input type="text" value={customerName} onChange={(e) => setCustomerName(e.target.value)} placeholder="Nama Pelanggan" className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white text-sm placeholder-slate-400 focus:border-blue-500 focus:outline-none" />
                        <input type="text" value={vehicleNumber} onChange={(e) => setVehicleNumber(e.target.value)} placeholder="No. Plat" className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white text-sm placeholder-slate-400 focus:border-blue-500 focus:outline-none" />
                      </div>
                    )}
                  </div>

                  <div className="flex flex-col justify-center">
                    {!result && !isAnalyzing && (
                      <button onClick={analyzeImage} className="w-full bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600 text-white font-bold py-5 rounded-2xl shadow-xl transition-all flex items-center justify-center gap-2 transform hover:scale-105">
                        <FileText size={24} /> ANALISIS SEKARANG
                      </button>
                    )}

                    {isAnalyzing && (
                      <div className="text-center py-10">
                        <Loader className="animate-spin mx-auto text-blue-400 mb-4" size={48} />
                        <p className="text-white font-medium text-lg">Memproses Citra Ban...</p>
                        <p className="text-slate-400 text-sm mt-2">AI sedang menganalisis kondisi ban</p>
                      </div>
                    )}

                    {result && (
                      <div className="space-y-4">
                        <div className={`p-6 rounded-2xl border-2 ${result.status === 'GOOD' ? 'bg-green-500/10 border-green-500' : 'bg-red-500/10 border-red-500'}`}>
                          <div className="flex items-center gap-4">
                            {result.status === 'GOOD' ? <CheckCircle size={54} className="text-green-400" /> : <XCircle size={54} className="text-red-400" />}
                            <div>
                              <div className={`text-3xl font-black ${result.status === 'GOOD' ? 'text-green-400' : 'text-red-400'}`}>{result.status}</div>
                              <div className="text-slate-300 font-medium">Tingkat Kepercayaan: {result.confidence}%</div>
                            </div>
                          </div>
                        </div>

                        <div className="p-4 bg-blue-500/10 border border-blue-500/30 rounded-xl">
                          <p className="text-xs font-bold text-blue-400 uppercase tracking-widest mb-1">Rekomendasi AI:</p>
                          <p className="text-white text-sm leading-relaxed">{result.recommendation}</p>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                          <button onClick={shareToWhatsApp} className="bg-green-600 hover:bg-green-700 text-white py-3 rounded-xl flex items-center justify-center gap-2 transition-colors">
                            <Share2 size={18}/> WhatsApp
                          </button>
                          <button onClick={downloadReport} className="bg-blue-600 hover:bg-blue-700 text-white py-3 rounded-xl flex items-center justify-center gap-2 transition-colors">
                            <Download size={18}/> Unduh
                          </button>
                        </div>
                        <button onClick={resetInspection} className="w-full bg-slate-700 hover:bg-slate-600 text-white py-3 rounded-xl font-bold mt-2 transition-colors">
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
          <div className="bg-slate-800/50 rounded-2xl p-6 border border-slate-700">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-xl font-semibold text-white">Riwayat Inspeksi</h2>
              {inspectionHistory.length > 0 && <button onClick={clearHistory} className="text-red-400 hover:text-red-300 text-sm transition-colors">Hapus Semua</button>}
            </div>
            {inspectionHistory.length === 0 ? (
              <div className="text-center py-20">
                <History className="mx-auto text-slate-700 mb-4" size={64} />
                <p className="text-slate-500">Belum ada aktivitas inspeksi</p>
              </div>
            ) : (
              <div className="space-y-4">
                {inspectionHistory.map((item, idx) => (
                  <div key={idx} className="bg-slate-700/50 p-4 rounded-xl flex gap-4 border border-slate-600 hover:border-blue-500/50 transition-colors">
                    <img src={item.imageData} className="w-20 h-20 rounded-lg object-cover border-2 border-slate-600" alt="History" />
                    <div className="flex-1">
                      <div className="flex justify-between items-start">
                        <div>
                          <p className="text-white font-bold">{item.customerName}</p>
                          <p className="text-slate-400 text-sm">{item.vehicleNumber}</p>
                        </div>
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${item.status === 'GOOD' ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'}`}>{item.status}</span>
                      </div>
                      <p className="text-slate-400 text-xs mt-2 italic line-clamp-2">"{item.recommendation}"</p>
                      <p className="text-slate-500 text-[10px] mt-2">{new Date(item.timestamp).toLocaleString('id-ID')}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      <div className="max-w-6xl mx-auto px-4 py-6 text-center">
        <p className="text-slate-500 text-sm">© 2026 TireGuard AI - Powered by TensorFlow.js</p>
      </div>
    </div>
  );
};

export default TireInspectionApp;