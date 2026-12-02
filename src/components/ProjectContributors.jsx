export default function ProjectContributors({ names }) {
  return <p className="project-contributors"><span>Contributors</span> {names.join(' · ')}</p>
}
