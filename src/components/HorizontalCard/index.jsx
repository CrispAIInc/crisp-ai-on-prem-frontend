import { useContext, useState } from 'react';
import { MainContext } from '../../contexts/mainContext.jsx';
import { AudioLines } from "lucide-react";
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import MenuBookIcon from '@mui/icons-material/MenuBook';
import PreviewModal from '../PreviewModal';
import GsFile from '../GsFile/index.jsx';

function HorizontalCard({ item, workspaceContainer }) {

    const { setCurrentResource, theme, setJumpToPage, contentPanelContainerRef } = useContext(MainContext);
    const [isLightboxOpen, setLightboxOpen] = useState(false);

    function closeLightbox() {
        setLightboxOpen(false);
    }

    return (
        <div key={item.id} className={`relative grid grid-cols-[64px_1fr] gap-3 p-3 ${theme === "light" ? 'bg-background' : 'bg-[radial-gradient(circle_at_20%_20%,rgba(171,95,199,0.10),transparent_45%),radial-gradient(circle_at_80%_30%,rgba(119,83,237,0.08),transparent_45%),radial-gradient(circle_at_50%_80%,rgba(99,102,241,0.06),transparent_50%)] backdrop-blur-sm'} rounded-md shadow-md mb-4`}>
            {/* item thumbnail */}
            <div className="relative w-20 h-20 rounded-md cursor-pointer " onClick={() => setLightboxOpen(true)}>
                {(item.keyframe_url || item.thumbnail_url) ? (
                    <GsFile gsUrl={item.keyframe_url ?? item.thumbnail_url} alt="chapter" className="object-cover w-full h-full rounded-md lg:max-w-full" />
                ) : (
                    <div className="flex items-center justify-center w-full h-full bg-gray-200 rounded-md">
                        <AudioLines className="object-cover w-full h-full rounded-md" />
                    </div>
                )}
            </div>
            {isLightboxOpen && (
                <PreviewModal closeLightbox={closeLightbox} content={item.keyframe_url ?? item.thumbnail_url} classNames={`h-full ${'page' in item ? '!w-1/3 !h-full' : '!w-[55vw] !h-[65vh]'}`} />
            )}
            {/* item content */}
            <div className="flex flex-col gap-1 select-text">
                {
                    item.timestamp ? <div className='flex items-center gap-1 mb-0 cursor-pointer select-none text-primary-300 w-fit' onClick={() => {

                        setCurrentResource(prev => ({ ...prev, timestamp: item.timestamp[0] }));
                        workspaceContainer?.current?.scrollIntoView({
                            behavior: "smooth",
                            block: "start",
                        });
                    }}>
                        <AccessTimeIcon style={{ fontSize: "15px", fontWeight: "semibold" }} />
                        <span className="text-sm font-semibold tracking-wider">{item.timestamp[0]} - {item.timestamp[1]}</span>
                    </div> : <div className='flex items-center gap-2 mb-0 text-[9px] cursor-pointer font-bold text-primary-300 w-fit' onClick={() => {

                        setJumpToPage({ page: parseInt(item.page) });
                        workspaceContainer.current.scrollTo({
                            top: 0,
                            behavior: "smooth", // Enables smooth scrolling
                        });
                    }}>
                        <MenuBookIcon /> <span className="text-md">{item.page}</span>
                    </div>
                }
                <h5 className={`text-[13px] mb-1 font-semibold line-clamp-2 w-fit ${theme === 'light' ? 'text-textColor-200' : 'text-textColor-100'}`}>{item.title}</h5>
                {/* <OverlayTrigger className='tooltip' placement="right" overlay={(props) => renderTooltip(props, item.content)}> */}
                <p className="text-[14px] text-gray-600">{item.content}</p>
                {/* </OverlayTrigger> */}
            </div >
        </div >
    );
}

export default HorizontalCard;