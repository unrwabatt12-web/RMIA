import { useState, useCallback } from 'react';
import { analysisService } from '../services/analysisService';
import { useToast } from './useToast';

/**
 * Custom hook for managing analysis operations
 */
export const useAnalysis = () => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [progress, setProgress] = useState(0);
  const toast = useToast();

  /**
   * Analyze an image
   */
  const analyzeImage = useCallback(async (formData) => {
    setLoading(true);
    setError(null);
    setProgress(0);

    try {
      const response = await analysisService.analyzeImage(
        formData,
        (progressPercent) => {
          setProgress(progressPercent);
        }
      );

      if (response.success) {
        toast.success('Image analyzed successfully!');
        return response.analysis;
      } else {
        throw new Error(response.error || 'Analysis failed');
      }
    } catch (err) {
      const errorMessage = err.error || err.message || 'Failed to analyze image';
      setError(errorMessage);
      toast.error(errorMessage);
      throw err;
    } finally {
      setLoading(false);
      setProgress(0);
    }
  }, [toast]);

  /**
   * Get analysis history
   */
  const getHistory = useCallback(async (limit = 50, offset = 0) => {
    setLoading(true);
    setError(null);

    try {
      const response = await analysisService.getAnalyses(limit, offset);
      if (response.success) {
        return response.analyses || [];
      } else {
        throw new Error(response.error || 'Failed to load history');
      }
    } catch (err) {
      const errorMessage = err.error || err.message || 'Failed to load history';
      setError(errorMessage);
      return [];
    } finally {
      setLoading(false);
    }
  }, []);

  /**
   * Get single analysis
   */
  const getAnalysis = useCallback(async (analysisId) => {
    setLoading(true);
    setError(null);

    try {
      const response = await analysisService.getAnalysis(analysisId);
      if (response.success) {
        return response.analysis;
      } else {
        throw new Error(response.error || 'Failed to load analysis');
      }
    } catch (err) {
      const errorMessage = err.error || err.message || 'Failed to load analysis';
      setError(errorMessage);
      toast.error(errorMessage);
      return null;
    } finally {
      setLoading(false);
    }
  }, [toast]);

  /**
   * Delete an analysis
   */
  const deleteAnalysis = useCallback(async (analysisId) => {
    setLoading(true);
    setError(null);

    try {
      const response = await analysisService.deleteAnalysis(analysisId);
      if (response.success) {
        toast.success('Analysis deleted successfully');
        return true;
      } else {
        throw new Error(response.error || 'Failed to delete analysis');
      }
    } catch (err) {
      const errorMessage = err.error || err.message || 'Failed to delete analysis';
      setError(errorMessage);
      toast.error(errorMessage);
      return false;
    } finally {
      setLoading(false);
    }
  }, [toast]);

  /**
   * Download analysis report
   */
  const downloadReport = useCallback(async (analysisId, patientName = 'patient') => {
    setLoading(true);
    setError(null);

    try {
      const blob = await analysisService.downloadReport(analysisId);
      const filename = `TB_Analysis_Report_${patientName}_${new Date().toISOString().split('T')[0]}.pdf`;
      
      // Create download link
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.style.display = 'none';
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);

      toast.success('Report downloaded successfully');
      return true;
    } catch (err) {
      const errorMessage = err.error || err.message || 'Failed to download report';
      setError(errorMessage);
      toast.error(errorMessage);
      return false;
    } finally {
      setLoading(false);
    }
  }, [toast]);

  /**
   * Get analysis statistics
   */
  const getStatistics = useCallback(async (period = 'month') => {
    setLoading(true);
    setError(null);

    try {
      const response = await analysisService.getStatistics(period);
      if (response.success) {
        return response.statistics;
      } else {
        throw new Error(response.error || 'Failed to load statistics');
      }
    } catch (err) {
      const errorMessage = err.error || err.message || 'Failed to load statistics';
      setError(errorMessage);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  return {
    loading,
    error,
    progress,
    analyzeImage,
    getHistory,
    getAnalysis,
    deleteAnalysis,
    downloadReport,
    getStatistics,
  };
};