import { connect } from 'react-redux';
import miradorDownloadPlugin from '../src/miradorDownloadPlugin';
import { fireEvent, render, screen } from './test-utils';
import MenuList from '@mui/material/MenuList';

function createWrapper(props) {
  return render(
    <MenuList>
      <miradorDownloadPlugin.component handleClose={() => {}} openDownloadDialog={() => {}} t={(k) => k} {...props} />
    </MenuList>,
  );
}

describe('miradorDownloadPlugin', () => {
  it('sets the correct target to "WindowTopBarPluginMenu"', () => {
    expect(miradorDownloadPlugin.target).toBe('WindowTopBarPluginMenu');
  });
  describe('Component Rendering', () => {
    it('displays a "Download" element when rendered', () => {
      createWrapper();
      const downloadElement = screen.queryByText(/mirador-dl-plugin\.download/i);
      expect(downloadElement).toBeInTheDocument();
    });
  });
});

describe('MenuItem', () => {
  it('triggers both openDownloadDialog and handleClose when "Download" is clicked', async () => {
    const handleClose = vi.fn();
    const openDownloadDialog = vi.fn();
    createWrapper({ handleClose, openDownloadDialog });
    const openDownloadDialogButton = await screen.findByText(/mirador-dl-plugin\.download/);
    fireEvent.click(openDownloadDialogButton);
    expect(handleClose).toHaveBeenCalled();
    expect(openDownloadDialog).toHaveBeenCalled();
  });
});

describe('Download availability', () => {
  const Download = connect(miradorDownloadPlugin.mapStateToProps)(miradorDownloadPlugin.component);
  const rendering = [{ '@id': 'https://example.org/book.pdf', format: 'application/pdf' }];
  const image = { '@id': 'https://example.org/image.jpg', '@type': 'dctypes:Image' };

  function renderMenu({ manifest = {}, sequence = {}, canvas = {}, visibleCanvases = ['first'] } = {}) {
    const json = {
      '@context': 'http://iiif.io/api/presentation/2/context.json',
      '@type': 'sc:Manifest',
      '@id': 'book',
      sequences: [
        {
          '@type': 'sc:Sequence',
          '@id': 'pages',
          canvases: [
            { '@type': 'sc:Canvas', '@id': 'first', ...canvas },
            { '@type': 'sc:Canvas', '@id': 'second', images: [{ resource: image }] },
          ],
          ...sequence,
        },
      ],
      ...manifest,
    };
    const openDownloadDialog = vi.fn();
    render(
      <MenuList>
        <Download windowId="reader" openDownloadDialog={openDownloadDialog} />
      </MenuList>,
      {
        preloadedState: {
          manifests: { book: { json } },
          windows: { reader: { manifestId: 'book', visibleCanvases } },
        },
      },
    );
    return openDownloadDialog;
  }

  it('disables Download when only an off-screen canvas has an image', () => {
    const openDownloadDialog = renderMenu();
    const item = screen.getByRole('menuitem');
    expect(item).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(item);
    expect(openDownloadDialog).not.toHaveBeenCalled();
  });

  it.each([
    [
      'an image service',
      {
        canvas: {
          images: [
            {
              resource: {
                ...image,
                service: { '@id': 'https://example.org/iiif/image', profile: 'http://iiif.io/api/image/2/level2.json' },
              },
            },
          ],
        },
      },
    ],
    ['the second visible page', { visibleCanvases: ['first', 'second'] }],
    ['the canvas', { canvas: { rendering } }],
    ['the sequence', { sequence: { rendering } }],
    ['the manifest', { manifest: { rendering } }],
  ])('keeps Download enabled for a resource on %s', (source, options) => {
    renderMenu(options);
    expect(screen.getByRole('menuitem')).not.toHaveAttribute('aria-disabled', 'true');
  });
});
