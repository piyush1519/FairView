import { createContext, useContext, useState } from 'react'

const AuditCtx = createContext(null)

export function AuditProvider({ children }) {
  const [result,       setResult]       = useState(null)
  const [loading,      setLoading]      = useState(false)
  const [error,        setError]        = useState(null)
  const [uploadId,     setUploadId]     = useState(null)  // kept for mitigation calls
  const [auditConfig,  setAuditConfig]  = useState({ targetColumn:'target', sensitiveAttrs:'' })
  const [studentMode,  setStudentMode]  = useState(true)   // on by default

  return (
    <AuditCtx.Provider value={{
      result, setResult,
      loading, setLoading,
      error, setError,
      uploadId, setUploadId,
      auditConfig, setAuditConfig,
      studentMode, setStudentMode,
    }}>
      {children}
    </AuditCtx.Provider>
  )
}

export const useAudit = () => useContext(AuditCtx)
