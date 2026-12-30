import { useCallback } from 'react';
import PropTypes from 'prop-types';
import { getManifestoInstance, getMiradorCanvasWrapper, getVisibleCanvases, useTranslation } from 'mirador';
import MenuItem from '@mui/material/MenuItem';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import VerticalAlignBottomIcon from '@mui/icons-material/VerticalAlignBottom';
import translations from './translations';

const downloadDialogReducer = (state = {}, action) => {
  if (action.type === 'OPEN_WINDOW_DIALOG') {
    return {
      ...state,
      [action.windowId]: {
        openDialog: action.dialogType,
      },
    };
  }

  if (action.type === 'CLOSE_WINDOW_DIALOG') {
    return {
      ...state,
      [action.windowId]: {
        openDialog: null,
      },
    };
  }
  return state;
};

const mapStateToProps = (state, { windowId }) => {
  const manifest = getManifestoInstance(state, { windowId });
  const getMiradorCanvas = getMiradorCanvasWrapper(state);
  const hasDownload =
    manifest?.getRenderings()?.length ||
    manifest?.getSequences()?.[0]?.getRenderings()?.length ||
    getVisibleCanvases(state, { windowId }).some((canvas) => {
      if (canvas.getRenderings()?.length) return true;
      const wrapper = getMiradorCanvas(canvas);
      return (
        wrapper.iiifImageResources.length > 0 ||
        wrapper.imageResources.some(
          (resource) =>
            resource.getProperty('type') === 'Image' ||
            resource.getProperty('type') === 'dctypes:Image' ||
            resource.getProperty('format')?.startsWith('image/'),
        )
      );
    });

  return { disabled: !hasDownload };
};

const mapDispatchToProps = (dispatch, { windowId }) => ({
  openDownloadDialog: () => dispatch({ type: 'OPEN_WINDOW_DIALOG', windowId, dialogType: 'download' }),
});

function MiradorDownload({ disabled = false, handleClose = () => {}, openDownloadDialog = () => {} }) {
  const openDialogAndCloseMenu = useCallback(() => {
    openDownloadDialog();
    handleClose();
  }, [handleClose, openDownloadDialog]);

  const { t } = useTranslation();

  return (
    <MenuItem disabled={disabled} onClick={openDialogAndCloseMenu}>
      <ListItemIcon>
        <VerticalAlignBottomIcon />
      </ListItemIcon>
      <ListItemText slotProps={{ primary: { variant: 'body1' } }}>{t('mirador-dl-plugin.download')}</ListItemText>
    </MenuItem>
  );
}

MiradorDownload.propTypes = {
  disabled: PropTypes.bool,
  handleClose: PropTypes.func,
  openDownloadDialog: PropTypes.func,
};

export default {
  target: 'WindowTopBarPluginMenu',
  mode: 'add',
  name: 'MiradorDownloadPlugin',
  component: MiradorDownload,
  config: {
    translations,
  },
  mapStateToProps,
  mapDispatchToProps,
  reducers: {
    windowDialogs: downloadDialogReducer,
  },
};
