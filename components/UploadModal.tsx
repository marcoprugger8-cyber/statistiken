import React, { useState, useCallback } from 'react';
import { extractDataFromImages, extractTableDataFromImage, extractFixturesFromImages } from '../services/geminiService';
import { ProcessedImport, ProcessedTableImport, Match } from '../types';
import { UploadIcon, FileIcon, TrashIcon } from './icons';

interface UploadModalProps {
    onClose: () => void;
    onComplete: (result: ProcessedImport | ProcessedTableImport | {matches: Match[]}) => void;
    uploadMode: 'table' | 'matches' | 'fixtures';
}

export const UploadModal: React.FC<UploadModalProps> = ({ onClose, onComplete, uploadMode }) => {
    const [files, setFiles] = useState<File[]>([]);
    const [isDragging, setIsDragging] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleFileChange = (newFiles: FileList | null) => {
        if (newFiles) {
            const imageFiles = Array.from(newFiles).filter(file => file.type.startsWith('image/'));
            if (uploadMode === 'table') {
                setFiles(imageFiles.length > 0 ? [imageFiles[0]] : []);
            } else {
                setFiles(prev => [...prev, ...imageFiles]);
            }
        }
    };

    const handleDragEnter = (e: React.DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragging(true);
    };

    const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragging(false);
    };

    const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        e.stopPropagation();
    };

    const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragging(false);
        if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
            handleFileChange(e.dataTransfer.files);
        }
    };
    
    const removeFile = (index: number) => {
        setFiles(prev => prev.filter((_, i) => i !== index));
    };

    const handleUpload = async () => {
        if (files.length === 0) return;
        setIsLoading(true);
        setError(null);
        try {
            if (uploadMode === 'table') {
                const result: ProcessedTableImport = await extractTableDataFromImage(files[0]);
                onComplete(result);
            } else if (uploadMode === 'matches') {
                const result: ProcessedImport = await extractDataFromImages(files);
                onComplete(result);
            } else if (uploadMode === 'fixtures') {
                const result: {matches: Match[]} = await extractFixturesFromImages(files);
                onComplete(result);
            }
            onClose();
        } catch (e) {
            setError(e instanceof Error ? e.message : "An unknown error occurred during upload.");
        } finally {
            setIsLoading(false);
        }
    };

    const modalConfig = {
        table: {
            title: 'Upload League Table',
            description: 'Select a single screenshot of the current league standings.',
            buttonText: 'Import Table',
            allowMultiple: false,
        },
        matches: {
            title: 'Upload Match Screenshots',
            description: 'Drag & drop your PNG or JPG files here, or click to select files.',
            buttonText: 'Import Matches',
            allowMultiple: true,
        },
        fixtures: {
            title: 'Upload Upcoming Fixtures',
            description: 'Upload a screenshot of the match schedule to add upcoming games.',
            buttonText: 'Import Fixtures',
            allowMultiple: true,
        },
    };

    const currentConfig = modalConfig[uploadMode];

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-70 backdrop-blur-sm animate-fade-in" onClick={onClose}>
            <div className="relative bg-slate-900/70 backdrop-blur-xl border border-slate-700 rounded-xl shadow-2xl w-full max-w-2xl mx-4 animate-fade-in-down" onClick={e => e.stopPropagation()}>
                 <div className="p-6 border-b border-slate-700/80">
                    <h2 className="text-2xl font-bold text-white">{currentConfig.title}</h2>
                    <p className="mt-1 text-sm text-slate-400">{currentConfig.description}</p>
                </div>

                <div className="p-6">
                    <div
                        onDragEnter={handleDragEnter}
                        onDragLeave={handleDragLeave}
                        onDragOver={handleDragOver}
                        onDrop={handleDrop}
                        className={`relative flex justify-center items-center w-full h-48 border-2 border-dashed rounded-lg transition-colors duration-300 ${isDragging ? 'border-primary-500 bg-primary-500/10' : 'border-slate-600 hover:border-slate-500 bg-slate-800/50'}`}
                    >
                        <label htmlFor="file-upload" className="relative z-10 flex flex-col items-center cursor-pointer text-slate-400 text-center p-4">
                            <UploadIcon className="w-12 h-12 text-slate-500" />
                            <span className="mt-2 font-semibold">Click to upload or drag and drop</span>
                            <span className="text-xs">PNG, JPG up to 10MB</span>
                            <input id="file-upload" type="file" multiple={currentConfig.allowMultiple} accept="image/png, image/jpeg" className="hidden" onChange={(e) => handleFileChange(e.target.files)} />
                        </label>
                    </div>

                    {files.length > 0 && (
                        <div className="mt-4 space-y-2 max-h-48 overflow-y-auto pr-2">
                            {files.map((file, index) => (
                                <div key={index} className="flex items-center justify-between bg-slate-800/60 p-2 rounded-md animate-fade-in-down">
                                    <div className="flex items-center truncate">
                                        <FileIcon className="w-5 h-5 text-slate-400" />
                                        <span className="ml-2 text-sm font-medium truncate">{file.name}</span>
                                    </div>
                                    <button onClick={() => removeFile(index)} className="p-1 rounded-full hover:bg-slate-700">
                                        <TrashIcon className="w-5 h-5 text-rose-500" />
                                    </button>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                {error && <div className="p-4 text-sm text-rose-300 bg-rose-900/50 border-t border-b border-rose-500/20">{error}</div>}

                <div className="p-6 flex justify-end items-center space-x-4 border-t border-slate-700/80 bg-slate-900/50 rounded-b-xl">
                    <button onClick={onClose} className="px-4 py-2 text-sm font-medium text-slate-200 bg-slate-700 border border-slate-600 rounded-md hover:bg-slate-600 transition-colors">Cancel</button>
                    <button
                        onClick={handleUpload}
                        disabled={files.length === 0 || isLoading}
                        className="inline-flex items-center px-4 py-2 text-sm font-medium text-white bg-gradient-to-br from-primary-600 to-emerald-600 rounded-md shadow-sm hover:scale-105 transition-transform disabled:bg-slate-500 disabled:from-slate-500 disabled:to-slate-500 disabled:cursor-not-allowed"
                    >
                        {isLoading ? (
                            <>
                                <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                </svg>
                                Processing...
                            </>
                        ) : (currentConfig.buttonText)}
                    </button>
                </div>
            </div>
        </div>
    );
};