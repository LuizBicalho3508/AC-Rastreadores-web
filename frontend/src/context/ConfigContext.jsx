import React, { createContext, useState, useContext, useEffect } from 'react';
import { getStorage } from '../services/api';

const ConfigContext = createContext();

export const ConfigProvider = ({ children }) => {
  const [config, setConfigState] = useState({
    appName: 'FleetVision',
    theme: { sidebarBg: '#1e293b', sidebarText: '#ffffff', primary: '#2563eb' },
    logo: ''
  });

  // Carrega e APLICA configurações
  useEffect(() => {
    const loadConfig = async () => {
      try {
        const stored = await getStorage('config');
        if (stored && Object.keys(stored).length > 0) {
          setConfigState(prev => ({ ...prev, ...stored }));
          
          // Aplica Favicon
          if (stored.logo) {
            let link = document.querySelector("link[rel~='icon']");
            if (!link) {
              link = document.createElement('link');
              link.rel = 'icon';
              document.getElementsByTagName('head')[0].appendChild(link);
            }
            link.href = stored.logo;
          }
          // Aplica Título
          if (stored.appName) {
            document.title = stored.appName;
          }
        }
      } catch (e) { console.warn("Config load error"); }
    };
    loadConfig();
  }, []);

  const setConfig = (newConfig) => {
    setConfigState(prev => ({ ...prev, ...newConfig }));
    if(newConfig.appName) document.title = newConfig.appName;
  };

  return (
    <ConfigContext.Provider value={{ config, setConfig }}>
      {children}
    </ConfigContext.Provider>
  );
};

export const useConfig = () => useContext(ConfigContext);
